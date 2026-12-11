import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { getHomeFeed, likePost, unlikePost } from './api';
import { homeKeys, useHomeFeed, useToggleLike } from './queries';
import { makePage, makePost } from './test-utils/home-fixture';
import type { HomeFeedPage } from './types';

jest.mock('./api', () => ({
  HOME_FEED_PAGE_SIZE: 20,
  getHomeFeed: jest.fn(),
  getMyProfile: jest.fn(),
  likePost: jest.fn(),
  unlikePost: jest.fn(),
}));
const mockGetHomeFeed = jest.mocked(getHomeFeed);
const mockLikePost = jest.mocked(likePost);
const mockUnlikePost = jest.mocked(unlikePost);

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

/** 피드 캐시에 글 하나를 넣어 둔 클라이언트 */
function seededClient(post = makePost()) {
  const client = createClient();
  client.setQueryData<InfiniteData<HomeFeedPage, number>>(homeKeys.feed(), {
    pages: [makePage([post])],
    pageParams: [0],
  });
  return client;
}

function cachedPost(client: QueryClient) {
  return client.getQueryData<InfiniteData<HomeFeedPage, number>>(homeKeys.feed())?.pages[0]
    ?.activitySimples[0];
}

beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('useHomeFeed', () => {
  test('다음 페이지가 있으면 페이지 번호를 하나 올려 부른다', async () => {
    mockGetHomeFeed
      .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 0, true))
      .mockResolvedValueOnce(makePage([makePost({ id: 2 })], 1, false));
    const { result } = await renderHook(() => useHomeFeed(), {
      wrapper: wrapperFor(createClient()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetHomeFeed).toHaveBeenLastCalledWith(0);
    // TanStack Query는 읽은 값이 바뀔 때만 다시 그린다. 화면처럼 미리 읽어 둔다.
    expect(result.current.data?.pages).toHaveLength(1);
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockGetHomeFeed).toHaveBeenLastCalledWith(1);
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });

  test('hasNext가 false면 다음 페이지가 없다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()], 0, false));
    const { result } = await renderHook(() => useHomeFeed(), {
      wrapper: wrapperFor(createClient()),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasNextPage).toBe(false);
  });
});

describe('useToggleLike', () => {
  test('누르자마자 하트와 수를 바꾼다(서버 응답 전)', async () => {
    let finish: () => void = () => undefined;
    mockLikePost.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    const client = seededClient();
    const { result } = await renderHook(() => useToggleLike(), { wrapper: wrapperFor(client) });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(cachedPost(client)?.social).toMatchObject({ isLiked: true }));
    expect(cachedPost(client)?.social?.likeCount).toBe(171);
    expect(mockLikePost).toHaveBeenCalledWith(1);
    await act(async () => finish());
  });

  test('서버가 실패하면 원래 하트와 수로 되돌리고 onError를 부른다', async () => {
    mockLikePost.mockRejectedValueOnce(new Error('fail'));
    const onError = jest.fn();
    const client = seededClient();
    const { result } = await renderHook(() => useToggleLike({ onError }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(cachedPost(client)?.social).toMatchObject({ isLiked: false, likeCount: 170 });
  });

  test('빠르게 눌렀다 취소하면 처음 상태로 남는다', async () => {
    mockLikePost.mockResolvedValueOnce(undefined);
    mockUnlikePost.mockResolvedValueOnce(undefined);
    const client = seededClient();
    const { result } = await renderHook(() => useToggleLike(), { wrapper: wrapperFor(client) });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));
    await act(async () => result.current.mutate({ postId: 1, liked: false }));

    await waitFor(() => expect(mockUnlikePost).toHaveBeenCalledWith(1));
    await waitFor(() => expect(result.current.isIdle || result.current.isSuccess).toBe(true));
    expect(cachedPost(client)?.social).toMatchObject({ isLiked: false, likeCount: 170 });
  });

  test('소셜 정보가 없는 글은 캐시를 바꾸지 않는다', async () => {
    mockLikePost.mockResolvedValueOnce(undefined);
    const client = seededClient(makePost({ social: null }));
    const { result } = await renderHook(() => useToggleLike(), { wrapper: wrapperFor(client) });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(cachedPost(client)?.social).toBeNull();
  });
});
