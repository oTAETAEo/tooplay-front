import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { notifyPostEdited } from '@/shared/api/post-edit-events';
import type { ReactNode } from 'react';

import { followUser, unfollowUser } from '@/shared/api/follow';
import { notifyPostRemoved } from '@/shared/api/post-removal';

import { likePost, recordPostView } from '@/shared/api/post-actions';
import { getShokFeed, getShokPost } from './api';
import {
  adjustShokCommentCount,
  connectShokToFollowChanges,
  connectShokToPostRemovals,
  shokKeys,
  useRecordShokView,
  useShokFeed,
  useShokPost,
  useToggleFollow,
  useToggleShokLike,
  connectShokToPostEdits,
} from './queries';
import { makeShokPage, makeShokPost } from './test-utils/shok-fixture';
import type { ShokFeedPage, ShokPost } from './types';

jest.mock('./api', () => ({
  SHOK_FEED_PAGE_SIZE: 20,
  getShokFeed: jest.fn(),
  getShokPost: jest.fn(),
}));
jest.mock('@/shared/api/post-actions', () => ({
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  recordPostView: jest.fn(),
}));
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  api: { post: jest.fn().mockResolvedValue({}), delete: jest.fn().mockResolvedValue({}) },
}));
jest.mock('@/shared/api/follow', () => ({
  ...jest.requireActual('@/shared/api/follow'),
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
}));
const mockGetShokFeed = jest.mocked(getShokFeed);
const mockGetShokPost = jest.mocked(getShokPost);
const mockLikePost = jest.mocked(likePost);
const mockRecordShokView = jest.mocked(recordPostView);
const mockFollowUser = jest.mocked(followUser);
const mockUnfollowUser = jest.mocked(unfollowUser);

type FeedData = InfiniteData<ShokFeedPage, number>;
const clients: QueryClient[] = [];

// 캐시 정리 타이머(gcTime)가 남으면 jest가 끝나지 않는다. 테스트마다 비운다.
function createClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return client;
}

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function seededClient(posts: ShokPost[] = [makeShokPost()]) {
  const client = createClient();
  client.setQueryData<FeedData>(shokKeys.feed(), { pages: [makeShokPage(posts)], pageParams: [0] });
  return client;
}

const postsOf = (client: QueryClient) =>
  client.getQueryData<FeedData>(shokKeys.feed())?.pages.flatMap((p) => p.activitySimples) ?? [];

beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('useShokFeed', () => {
  test('다음 페이지가 있으면 페이지 번호를 하나 올려 부르고, 없으면 멈춘다', async () => {
    mockGetShokFeed
      .mockResolvedValueOnce(makeShokPage([makeShokPost({ id: 1 })], 0, true))
      .mockResolvedValueOnce(makeShokPage([makeShokPost({ id: 2 })], 1, false));
    const { result } = await renderHook(() => useShokFeed(), {
      wrapper: wrapperFor(createClient()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetShokFeed).toHaveBeenLastCalledWith(0);
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockGetShokFeed).toHaveBeenLastCalledWith(1);
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });
});

describe('useToggleShokLike', () => {
  test('누르자마자 하트와 수를 바꾼다', async () => {
    let finish: () => void = () => undefined;
    mockLikePost.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    const client = seededClient();
    const { result } = await renderHook(() => useToggleShokLike(), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(postsOf(client)[0]?.social?.isLiked).toBe(true));
    expect(postsOf(client)[0]?.social?.likeCount).toBe(253001);
    await act(async () => finish());
  });

  test('서버가 실패하면 되돌리고 onError를 부른다', async () => {
    mockLikePost.mockRejectedValueOnce(new Error('fail'));
    const onError = jest.fn();
    const client = seededClient();
    const { result } = await renderHook(() => useToggleShokLike({ onError }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(postsOf(client)[0]?.social).toMatchObject({ isLiked: false, likeCount: 253000 });
  });
});

describe('useToggleFollow', () => {
  const author = (userId: number) => ({ userId, nickname: 'n', profile_image_url: null });
  const posts = () => [
    makeShokPost({ id: 1, author: author(7) }),
    makeShokPost({ id: 2, author: author(8) }),
    makeShokPost({ id: 3, author: author(7) }),
  ];

  test('같은 작성자의 글 모두 팔로우 상태로 바꾸고 다른 작성자는 그대로 둔다', async () => {
    mockFollowUser.mockResolvedValueOnce({ targetUserId: 7 });
    const client = seededClient(posts());
    const { result } = await renderHook(() => useToggleFollow(), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ userId: 7, following: true }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockFollowUser).toHaveBeenCalledWith(7);
    expect(postsOf(client).map((p) => p.social?.isFollowing)).toEqual([true, false, true]);
  });

  test('취소는 unfollow를 부른다', async () => {
    mockUnfollowUser.mockResolvedValueOnce({ targetUserId: 7 });
    const following = posts().map((p) => ({
      ...p,
      social: p.social && { ...p.social, isFollowing: true },
    }));
    const client = seededClient(following);
    const { result } = await renderHook(() => useToggleFollow(), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ userId: 7, following: false }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockUnfollowUser).toHaveBeenCalledWith(7);
    expect(postsOf(client).map((p) => p.social?.isFollowing)).toEqual([false, true, false]);
  });

  test('팔로우 실패 시 되돌리고 onError를 부른다', async () => {
    mockFollowUser.mockRejectedValueOnce(new Error('fail'));
    const onError = jest.fn();
    const client = seededClient(posts());
    const { result } = await renderHook(() => useToggleFollow({ onError }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ userId: 7, following: true }));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(postsOf(client).map((p) => p.social?.isFollowing)).toEqual([false, false, false]);
  });
});

describe('connectShokToFollowChanges', () => {
  // 프로필이나 팔로우 목록은 shared/api/follow의 실제 함수를 부른다. 그 함수가 보내는 알림을 그대로 쓴다
  const actualFollow =
    jest.requireActual<typeof import('@/shared/api/follow')>('@/shared/api/follow');
  let disconnect: () => void = () => undefined;
  afterEach(() => disconnect());

  test('다른 화면에서 팔로우를 바꾸면 그 작성자의 목록 글과 단건 글이 따라간다', async () => {
    const social = { likeCount: 0, commentCount: 0, isLiked: false, isFollowing: false, url: null };
    const author = (userId: number) => ({
      userId,
      nickname: `u${userId}`,
      profile_image_url: null,
    });
    const client = seededClient([
      makeShokPost({ id: 1, social, author: author(28) }),
      makeShokPost({ id: 2, social, author: author(5) }),
    ]);
    client.setQueryData(shokKeys.post(3), makeShokPost({ id: 3, social, author: author(28) }));
    disconnect = connectShokToFollowChanges(client);

    await actualFollow.followUser(28);
    expect(postsOf(client).map((p) => p.social?.isFollowing)).toEqual([true, false]);
    expect(client.getQueryData<ShokPost>(shokKeys.post(3))?.social?.isFollowing).toBe(true);

    await actualFollow.unfollowUser(28);
    expect(postsOf(client).map((p) => p.social?.isFollowing)).toEqual([false, false]);
    expect(client.getQueryData<ShokPost>(shokKeys.post(3))?.social?.isFollowing).toBe(false);
  });
});

describe('adjustShokCommentCount', () => {
  test('그 글의 댓글 수만 바꾸고 0 밑으로 내려가지 않는다', () => {
    const social = { likeCount: 0, commentCount: 1, isLiked: false, isFollowing: false, url: null };
    const client = seededClient([makeShokPost({ id: 1, social }), makeShokPost({ id: 2, social })]);

    adjustShokCommentCount(client, 1, 1);
    expect(postsOf(client).map((p) => p.social?.commentCount)).toEqual([2, 1]);

    adjustShokCommentCount(client, 2, -1);
    adjustShokCommentCount(client, 2, -1);
    expect(postsOf(client).map((p) => p.social?.commentCount)).toEqual([2, 0]);
  });

  test('캐시가 없으면 아무것도 하지 않는다', () => {
    const client = createClient();

    expect(() => adjustShokCommentCount(client, 1, 1)).not.toThrow();
    expect(client.getQueryData(shokKeys.feed())).toBeUndefined();
  });
});

describe('useShokPost', () => {
  test('글 하나를 받아 단건 캐시에 둔다', async () => {
    mockGetShokPost.mockResolvedValueOnce(makeShokPost({ id: 5 }));
    const client = createClient();
    const { result } = await renderHook(() => useShokPost(5), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetShokPost).toHaveBeenCalledWith(5);
    expect(client.getQueryData<ShokPost>(shokKeys.post(5))?.id).toBe(5);
  });

  test('enabled가 false면 받지 않는다', async () => {
    const client = createClient();
    await renderHook(() => useShokPost(5, { enabled: false }), { wrapper: wrapperFor(client) });

    expect(mockGetShokPost).not.toHaveBeenCalled();
  });
});

describe('단건 캐시 갱신', () => {
  const author = { userId: 7, nickname: 'n', profile_image_url: null };
  const clientWithSingles = () => {
    const client = seededClient([makeShokPost({ id: 1, author })]);
    client.setQueryData(shokKeys.post(1), makeShokPost({ id: 1, author }));
    client.setQueryData(shokKeys.post(2), makeShokPost({ id: 2, author }));
    return client;
  };
  const single = (client: QueryClient, id: number) =>
    client.getQueryData<ShokPost>(shokKeys.post(id));

  test('팔로우하면 목록과 모든 단건 캐시가 함께 바뀐다', async () => {
    mockFollowUser.mockResolvedValueOnce({ targetUserId: 7 });
    const client = clientWithSingles();
    const { result } = await renderHook(() => useToggleFollow(), { wrapper: wrapperFor(client) });

    await act(async () => result.current.mutate({ userId: 7, following: true }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(postsOf(client)[0]?.social?.isFollowing).toBe(true);
    expect(single(client, 1)?.social?.isFollowing).toBe(true);
    expect(single(client, 2)?.social?.isFollowing).toBe(true);
  });

  test('팔로우가 실패하면 단건 캐시도 되돌린다', async () => {
    mockFollowUser.mockRejectedValueOnce(new Error('fail'));
    const onError = jest.fn();
    const client = clientWithSingles();
    const { result } = await renderHook(() => useToggleFollow({ onError }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ userId: 7, following: true }));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(single(client, 1)?.social?.isFollowing).toBe(false);
    expect(single(client, 2)?.social?.isFollowing).toBe(false);
  });

  test('좋아요하면 단건 캐시의 수가 오르고 실패하면 되돌린다', async () => {
    mockLikePost.mockResolvedValueOnce(undefined);
    const client = clientWithSingles();
    const { result } = await renderHook(() => useToggleShokLike(), { wrapper: wrapperFor(client) });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(single(client, 1)?.social).toMatchObject({ isLiked: true, likeCount: 253001 });
    expect(single(client, 2)?.social).toMatchObject({ isLiked: false, likeCount: 253000 });
  });

  test('좋아요가 실패하면 단건 캐시도 되돌린다', async () => {
    mockLikePost.mockRejectedValueOnce(new Error('fail'));
    const onError = jest.fn();
    const client = clientWithSingles();
    const { result } = await renderHook(() => useToggleShokLike({ onError }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(single(client, 1)?.social).toMatchObject({ isLiked: false, likeCount: 253000 });
  });

  test('댓글 수를 맞추면 단건 캐시도 바뀐다', () => {
    const client = clientWithSingles();

    adjustShokCommentCount(client, 1, 1);

    expect(single(client, 1)?.social?.commentCount).toBe(1140);
    expect(single(client, 2)?.social?.commentCount).toBe(1139);
  });

  test('좋아요를 누르면 진행 중인 단건 조회를 취소한다', async () => {
    mockLikePost.mockResolvedValueOnce(undefined);
    const client = clientWithSingles();
    const cancel = jest.spyOn(client, 'cancelQueries');
    const { result } = await renderHook(() => useToggleShokLike(), { wrapper: wrapperFor(client) });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    expect(cancel).toHaveBeenCalledWith({ queryKey: ['shok', 'post'] });
  });
});

describe('useRecordShokView', () => {
  test('글마다 한 번만 조회를 올리고, 실패해도 조용히 넘어간다', async () => {
    mockRecordShokView.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    const client = createClient();
    const { rerender } = await renderHook(
      ({ postId }: { postId: number | undefined }) => useRecordShokView(postId),
      { wrapper: wrapperFor(client), initialProps: { postId: undefined as number | undefined } },
    );
    expect(mockRecordShokView).not.toHaveBeenCalled();

    await rerender({ postId: 2 });
    await rerender({ postId: 3 });
    await rerender({ postId: 2 });

    await waitFor(() => expect(mockRecordShokView).toHaveBeenCalledTimes(2));
    expect(mockRecordShokView.mock.calls.map(([id]) => id)).toEqual([2, 3]);
  });
});

describe('connectShokToPostRemovals', () => {
  test('아카이브하거나 지운 글을 목록과 단건 캐시에서 뺀다', () => {
    const client = seededClient([makeShokPost({ id: 1 }), makeShokPost({ id: 2 })]);
    client.setQueryData(shokKeys.post(1), makeShokPost({ id: 1 }));
    const disconnect = connectShokToPostRemovals(client);

    notifyPostRemoved(1);
    disconnect();

    expect(postsOf(client).map((post) => post.id)).toEqual([2]);
    expect(client.getQueryData(shokKeys.post(1))).toBeUndefined();
  });
});

describe('connectShokToPostEdits', () => {
  test('글을 고쳤다는 알림을 받으면 쇽 피드와 그 글 단건을 다시 받는다', () => {
    const client = new QueryClient();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const disconnect = connectShokToPostEdits(client);

    notifyPostEdited(1);
    disconnect();
    notifyPostEdited(2);

    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: shokKeys.feed() });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: shokKeys.post(1), exact: true });
    client.clear();
  });
});
