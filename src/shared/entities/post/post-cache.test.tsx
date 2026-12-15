import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { api } from '@/shared/api/client';
import { followUser, unfollowUser } from '@/shared/api/follow';
import { likePost, unlikePost } from '@/shared/api/post-actions';

import {
  connectPostCacheEvents,
  findCachedPostMap,
  registerPostCache,
  subscribePostEdits,
  subscribePostRemovals,
  syncPostCommentCount,
  syncPostEdited,
  syncPostRemoved,
  useTogglePostLike,
  withCommentDelta,
  withLike,
} from './index';

jest.mock('@/shared/api/post-actions', () => ({
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  recordPostView: jest.fn(),
}));
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  api: { post: jest.fn().mockResolvedValue({}), delete: jest.fn().mockResolvedValue({}) },
}));

const mockLikePost = jest.mocked(likePost);
const mockUnlikePost = jest.mocked(unlikePost);
const mockApi = jest.mocked(api);

type DummyPost = {
  id: number;
  authorId: number;
  social: { isLiked: boolean; likeCount: number; commentCount: number; isFollowing: boolean };
};

const FEED_A_KEY = ['testFeedA'] as const;
const FEED_B_KEY = ['testFeedB'] as const;

function makeDummy(id = 1, authorId = 7): DummyPost {
  return {
    id,
    authorId,
    social: { isLiked: false, likeCount: 10, commentCount: 3, isFollowing: false },
  };
}

describe('shared/entities/post 캐시 동기화', () => {
  let client: QueryClient;
  const unregisters: (() => void)[] = [];

  function registerDummyFeed(key: readonly string[], withMap = false) {
    unregisters.push(
      registerPostCache({
        cancelQueries: (qc) => qc.cancelQueries({ queryKey: key }),
        setLiked: (qc, postId, liked) => {
          qc.setQueryData<DummyPost[]>(key, (list) =>
            list?.map((p) =>
              p.id === postId && p.social.isLiked !== liked
                ? { ...p, social: withLike(p.social, liked) }
                : p,
            ),
          );
        },
        adjustCommentCount: (qc, postId, delta) => {
          qc.setQueryData<DummyPost[]>(key, (list) =>
            list?.map((p) =>
              p.id === postId ? { ...p, social: withCommentDelta(p.social, delta) } : p,
            ),
          );
        },
        removePost: (qc, postId) => {
          qc.setQueryData<DummyPost[]>(key, (list) => list?.filter((p) => p.id !== postId));
        },
        invalidatePost: (qc) => {
          qc.invalidateQueries({ queryKey: key });
        },
        setAuthorFollowing: (qc, userId, following) => {
          qc.setQueryData<DummyPost[]>(key, (list) =>
            list?.map((p) =>
              p.authorId === userId ? { ...p, social: { ...p.social, isFollowing: following } } : p,
            ),
          );
        },
        ...(withMap && {
          getMap: (_qc, postId) =>
            postId === 1 ? { encodedPolyline: 'poly1', start: null, end: null } : null,
        }),
      }),
    );
  }

  beforeEach(() => {
    jest.clearAllMocks();
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
    });
    client.setQueryData(FEED_A_KEY, [makeDummy(1, 7), makeDummy(2, 8)]);
    client.setQueryData(FEED_B_KEY, [makeDummy(1, 7)]);
    registerDummyFeed(FEED_A_KEY, true);
    registerDummyFeed(FEED_B_KEY, false);
  });

  afterEach(() => {
    unregisters.splice(0).forEach((fn) => fn());
    client.clear();
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

  test('어느 화면에서 좋아요를 누르든 등록된 모든 캐시가 함께 바뀌고, 실패하면 함께 되돌린다', async () => {
    mockLikePost.mockResolvedValueOnce(undefined);
    const { result } = await renderHook(() => useTogglePostLike(), { wrapper });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(client.getQueryData<DummyPost[]>(FEED_A_KEY)?.[0]?.social).toMatchObject({
      isLiked: true,
      likeCount: 11,
    });
    expect(client.getQueryData<DummyPost[]>(FEED_B_KEY)?.[0]?.social).toMatchObject({
      isLiked: true,
      likeCount: 11,
    });

    const onError = jest.fn();
    mockUnlikePost.mockRejectedValueOnce(new Error('network'));
    const { result: failHook } = await renderHook(() => useTogglePostLike({ onError }), {
      wrapper,
    });

    await act(async () => failHook.current.mutate({ postId: 1, liked: false }));
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));

    expect(client.getQueryData<DummyPost[]>(FEED_A_KEY)?.[0]?.social).toMatchObject({
      isLiked: true,
      likeCount: 11,
    });
    expect(client.getQueryData<DummyPost[]>(FEED_B_KEY)?.[0]?.social).toMatchObject({
      isLiked: true,
      likeCount: 11,
    });
  });

  test('댓글 수 증감을 등록된 모든 캐시에 한 번에 반영한다', () => {
    syncPostCommentCount(client, 1, 1);

    expect(client.getQueryData<DummyPost[]>(FEED_A_KEY)?.[0]?.social.commentCount).toBe(4);
    expect(client.getQueryData<DummyPost[]>(FEED_B_KEY)?.[0]?.social.commentCount).toBe(4);
  });

  test('글 삭제는 모든 캐시에서 글을 빼고 화면 닫기 리스너에도 알린다', () => {
    const removedListener = jest.fn();
    const unsubscribe = subscribePostRemovals(removedListener);

    syncPostRemoved(client, 1);
    unsubscribe();

    expect(client.getQueryData<DummyPost[]>(FEED_A_KEY)?.map((p) => p.id)).toEqual([2]);
    expect(client.getQueryData<DummyPost[]>(FEED_B_KEY)).toEqual([]);
    expect(removedListener).toHaveBeenCalledWith(1);
  });

  test('글 수정은 모든 캐시를 무효화하고 수정 리스너에도 알린다', () => {
    const editedListener = jest.fn();
    const unsubscribe = subscribePostEdits(editedListener);
    const invalidate = jest.spyOn(client, 'invalidateQueries');

    syncPostEdited(client, 1);
    unsubscribe();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: FEED_A_KEY });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: FEED_B_KEY });
    expect(editedListener).toHaveBeenCalledWith(1);
  });

  test('connectPostCacheEvents는 팔로우·언팔로우 API 알림을 모든 글 캐시에 전달한다', async () => {
    mockApi.post.mockResolvedValue({ targetUserId: 7 });
    mockApi.delete.mockResolvedValue({ targetUserId: 7 });
    const disconnect = connectPostCacheEvents(client);

    await followUser(7);
    expect(client.getQueryData<DummyPost[]>(FEED_A_KEY)?.[0]?.social.isFollowing).toBe(true);
    expect(client.getQueryData<DummyPost[]>(FEED_B_KEY)?.[0]?.social.isFollowing).toBe(true);

    await unfollowUser(7);
    expect(client.getQueryData<DummyPost[]>(FEED_A_KEY)?.[0]?.social.isFollowing).toBe(false);
    expect(client.getQueryData<DummyPost[]>(FEED_B_KEY)?.[0]?.social.isFollowing).toBe(false);

    disconnect();
  });

  test('findCachedPostMap은 등록된 캐시에서 경로 지도를 찾아 돌려준다', () => {
    expect(findCachedPostMap(client, 1)).toEqual({
      encodedPolyline: 'poly1',
      start: null,
      end: null,
    });
    expect(findCachedPostMap(client, 99)).toBeNull();
  });
});
