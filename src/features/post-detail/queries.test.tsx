import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { notifyPostEdited } from '@/shared/api/post-edit-events';
import type { ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';

import { likePost, recordPostView, unlikePost } from '@/shared/api/post-actions';
import { getPostDetail } from './api';
import {
  adjustDetailCommentCount,
  postDetailKeys,
  usePostDetail,
  useRecordView,
  useToggleDetailLike,
  connectPostDetailToPostEdits,
} from './queries';
import { makePostDetail } from './test-utils/post-detail-fixture';
import type { PostDetailResponse } from './types';

jest.mock('./api', () => ({
  getPostDetail: jest.fn(),
}));
jest.mock('@/shared/api/post-actions', () => ({
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  recordPostView: jest.fn(),
}));
const mockGetPostDetail = jest.mocked(getPostDetail);
const mockRecordPostView = jest.mocked(recordPostView);
const mockLikePost = jest.mocked(likePost);
const mockUnlikePost = jest.mocked(unlikePost);

const clients: QueryClient[] = [];

function createClient(retry: number | false = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry, retryDelay: 1, gcTime: Infinity } },
  });
  clients.push(client);
  return client;
}

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function seededClient(detail = makePostDetail()) {
  const client = createClient();
  client.setQueryData<PostDetailResponse>(postDetailKeys.detail(1), { activity: detail });
  return client;
}

function cached(client: QueryClient) {
  return client.getQueryData<PostDetailResponse>(postDetailKeys.detail(1))?.activity;
}

beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('usePostDetail', () => {
  test('activity를 돌려준다', async () => {
    const detail = makePostDetail();
    mockGetPostDetail.mockResolvedValueOnce({ activity: detail });
    const { result } = await renderHook(() => usePostDetail(1), {
      wrapper: wrapperFor(createClient()),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(detail);
  });

  test('POST_001(없는 글)은 다시 시도하지 않는다', async () => {
    mockGetPostDetail.mockRejectedValue(new ApiError(404, 'POST_001', 'not found'));
    const { result } = await renderHook(() => usePostDetail(1), {
      wrapper: wrapperFor(createClient(1)),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockGetPostDetail).toHaveBeenCalledTimes(1);
  });

  test('5xx는 앱 기본 재시도(2번)를 따른다', async () => {
    mockGetPostDetail.mockRejectedValue(new ApiError(500, 'G001', 'fail'));
    const { result } = await renderHook(() => usePostDetail(1), {
      wrapper: wrapperFor(createClient()),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(mockGetPostDetail).toHaveBeenCalledTimes(3);
  });
});

describe('useRecordView', () => {
  test('다시 그려도 한 번만 부른다', async () => {
    mockRecordPostView.mockResolvedValue(undefined);
    const { rerender } = await renderHook(() => useRecordView(1), {
      wrapper: wrapperFor(createClient()),
    });
    await rerender({});
    await rerender({});

    await waitFor(() => expect(mockRecordPostView).toHaveBeenCalledTimes(1));
    expect(mockRecordPostView).toHaveBeenCalledWith(1);
  });

  test('실패해도 에러를 던지지 않는다', async () => {
    mockRecordPostView.mockRejectedValue(new Error('fail'));

    await expect(
      renderHook(() => useRecordView(1), { wrapper: wrapperFor(createClient()) }),
    ).resolves.toBeDefined();
    await waitFor(() => expect(mockRecordPostView).toHaveBeenCalledTimes(1));
  });
});

describe('useToggleDetailLike', () => {
  test('누르자마자 하트와 수를 바꾸고 onLikedChange를 부른다', async () => {
    let finish: () => void = () => undefined;
    mockLikePost.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    const onLikedChange = jest.fn();
    const client = seededClient();
    const { result } = await renderHook(() => useToggleDetailLike({ onLikedChange }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(cached(client)?.social).toMatchObject({ isLiked: true }));
    expect(cached(client)?.social?.likeCount).toBe(171);
    expect(onLikedChange).toHaveBeenCalledWith(1, true);
    expect(mockLikePost).toHaveBeenCalledWith(1);
    await act(async () => finish());
  });

  test('서버가 실패하면 되돌리고 onLikedChange(!liked)와 onError를 부른다', async () => {
    mockLikePost.mockRejectedValueOnce(new Error('fail'));
    const onError = jest.fn();
    const onLikedChange = jest.fn();
    const client = seededClient();
    const { result } = await renderHook(() => useToggleDetailLike({ onError, onLikedChange }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(cached(client)?.social).toMatchObject({ isLiked: false, likeCount: 170 });
    expect(onLikedChange).toHaveBeenLastCalledWith(1, false);
  });

  test('취소는 DELETE를 부르고 수를 줄인다', async () => {
    mockUnlikePost.mockResolvedValueOnce(undefined);
    const client = seededClient(
      makePostDetail({
        social: { likeCount: 170, commentCount: 15, isLiked: true, isFollowing: false, url: null },
      }),
    );
    const { result } = await renderHook(() => useToggleDetailLike(), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: false }));

    await waitFor(() => expect(mockUnlikePost).toHaveBeenCalledWith(1));
    expect(cached(client)?.social).toMatchObject({ isLiked: false, likeCount: 169 });
  });

  test('소셜 정보가 없으면 캐시를 그대로 두고 서버는 부른다', async () => {
    mockLikePost.mockResolvedValueOnce(undefined);
    const client = seededClient(makePostDetail({ social: null }));
    const { result } = await renderHook(() => useToggleDetailLike(), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate({ postId: 1, liked: true }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(cached(client)?.social).toBeNull();
    expect(mockLikePost).toHaveBeenCalledWith(1);
  });
});

describe('adjustDetailCommentCount', () => {
  test('댓글 수를 하나 올린다', () => {
    const client = seededClient();
    adjustDetailCommentCount(client, 1, 1);
    expect(cached(client)?.social?.commentCount).toBe(16);
  });

  test('캐시가 없으면 아무 일 없다', () => {
    const client = createClient();
    expect(() => adjustDetailCommentCount(client, 1, 1)).not.toThrow();
    expect(client.getQueryData(postDetailKeys.detail(1))).toBeUndefined();
  });

  test('0 밑으로 내려가지 않는다', () => {
    const client = seededClient(
      makePostDetail({
        social: { likeCount: 1, commentCount: 0, isLiked: false, isFollowing: false, url: null },
      }),
    );
    adjustDetailCommentCount(client, 1, -1);
    expect(cached(client)?.social?.commentCount).toBe(0);
  });
});

describe('connectPostDetailToPostEdits', () => {
  test('글을 고쳤다는 알림을 받으면 그 글의 상세를 다시 받는다', () => {
    const client = new QueryClient();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const disconnect = connectPostDetailToPostEdits(client);

    notifyPostEdited(1);
    disconnect();
    notifyPostEdited(2);

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: postDetailKeys.detail(1) });
    client.clear();
  });
});
