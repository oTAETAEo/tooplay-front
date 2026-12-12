import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { followUser, unfollowUser } from '@/shared/api/follow';

import { getShokFeed, likePost } from './api';
import {
  adjustShokCommentCount,
  shokKeys,
  useShokFeed,
  useToggleFollow,
  useToggleShokLike,
} from './queries';
import { makeShokPage, makeShokPost } from './test-utils/shok-fixture';
import type { ShokFeedPage, ShokPost } from './types';

jest.mock('./api', () => ({
  SHOK_FEED_PAGE_SIZE: 20,
  getShokFeed: jest.fn(),
  likePost: jest.fn(),
  unlikePost: jest.fn(),
}));
jest.mock('@/shared/api/follow', () => ({
  ...jest.requireActual('@/shared/api/follow'),
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
}));
const mockGetShokFeed = jest.mocked(getShokFeed);
const mockLikePost = jest.mocked(likePost);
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
