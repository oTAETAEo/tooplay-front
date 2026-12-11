import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createComment, deleteComment, getComments, reportComment } from './api';
import {
  commentKeys,
  useComments,
  useCreateComment,
  useDeleteComment,
  useReportComment,
} from './queries';
import { makeComment, makeCommentPage } from './test-utils/comment-fixture';
import type { CommentPage } from './types';

jest.mock('./api', () => ({
  COMMENT_PAGE_SIZE: 20,
  COMMENT_MAX_LENGTH: 500,
  getComments: jest.fn(),
  createComment: jest.fn(),
  deleteComment: jest.fn(),
  reportComment: jest.fn(),
}));
const mockGetComments = jest.mocked(getComments);
const mockCreateComment = jest.mocked(createComment);
const mockDeleteComment = jest.mocked(deleteComment);
const mockReportComment = jest.mocked(reportComment);

const POST_ID = 5;
const clients: QueryClient[] = [];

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

type Data = InfiniteData<CommentPage, string | null>;

function seededClient(ids: number[]) {
  const client = createClient();
  client.setQueryData<Data>(commentKeys.list(POST_ID), {
    pages: [makeCommentPage(ids.map((id) => makeComment({ id })))],
    pageParams: [null],
  });
  return client;
}

const cachedIds = (client: QueryClient) =>
  client
    .getQueryData<Data>(commentKeys.list(POST_ID))
    ?.pages.flatMap((page) => page.comments.map((comment) => comment.id));

beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('useComments', () => {
  test('첫 페이지는 커서 없이, 다음 페이지는 받은 nextCursor 그대로 부른다', async () => {
    mockGetComments
      .mockResolvedValueOnce(makeCommentPage([makeComment({ id: 2 })], 'abc'))
      .mockResolvedValueOnce(makeCommentPage([makeComment({ id: 1 })]));
    const { result } = await renderHook(() => useComments(POST_ID), {
      wrapper: wrapperFor(createClient()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGetComments).toHaveBeenLastCalledWith(POST_ID, null);
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockGetComments).toHaveBeenLastCalledWith(POST_ID, 'abc');
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });
});

describe('useCreateComment', () => {
  test('댓글을 보내고 목록을 처음부터 다시 받은 뒤 onSuccess를 부른다', async () => {
    mockCreateComment.mockResolvedValueOnce({ commentId: 3 });
    mockGetComments.mockResolvedValue(makeCommentPage([makeComment({ id: 3 })]));
    const onSuccess = jest.fn();
    const client = seededClient([1]);
    const { result } = await renderHook(
      () => {
        useComments(POST_ID);
        return useCreateComment(POST_ID, { onSuccess });
      },
      { wrapper: wrapperFor(client) },
    );

    await act(async () => result.current.mutate('안녕'));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(mockCreateComment).toHaveBeenCalledWith(POST_ID, '안녕');
    await waitFor(() => expect(cachedIds(client)).toEqual([3]));
  });

  test('다시 받는 동안 기존 목록을 비우지 않고, 받은 뒤에는 첫 페이지만 남긴다', async () => {
    mockCreateComment.mockResolvedValueOnce({ commentId: 9 });
    let respond: (page: CommentPage) => void = () => undefined;
    mockGetComments.mockReset();
    mockGetComments.mockReturnValueOnce(new Promise((resolve) => (respond = resolve)));
    const client = createClient();
    // 화면을 열 때의 자동 새로고침은 빼고 댓글 쓴 뒤의 새로고침만 본다
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity, staleTime: Infinity } });
    client.setQueryData<Data>(commentKeys.list(POST_ID), {
      pages: [
        makeCommentPage([makeComment({ id: 2 })], 'next'),
        makeCommentPage([makeComment({ id: 1 })]),
      ],
      pageParams: [null, 'next'],
    });
    const { result } = await renderHook(
      () => ({ list: useComments(POST_ID), create: useCreateComment(POST_ID) }),
      { wrapper: wrapperFor(client) },
    );

    await act(async () => result.current.create.mutate('새 댓글'));

    await waitFor(() => expect(mockGetComments).toHaveBeenCalledWith(POST_ID, null));
    expect(result.current.list.isPending).toBe(false);
    expect(cachedIds(client)).toEqual([2]);

    await act(async () => respond(makeCommentPage([makeComment({ id: 9 })], 'n2')));
    await waitFor(() => expect(cachedIds(client)).toEqual([9]));
    expect(mockGetComments).toHaveBeenCalledTimes(1);
  });
});

describe('useDeleteComment', () => {
  test('서버 응답 전에 목록에서 뺀다', async () => {
    let finish: () => void = () => undefined;
    mockDeleteComment.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    const client = seededClient([1, 2]);
    const { result } = await renderHook(() => useDeleteComment(POST_ID), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate(1));

    await waitFor(() => expect(cachedIds(client)).toEqual([2]));
    expect(mockDeleteComment).toHaveBeenCalledWith(POST_ID, 1);
    await act(async () => finish());
  });

  test('실패하면 댓글을 되돌리고 onError만 부른다', async () => {
    mockDeleteComment.mockRejectedValueOnce(new Error('fail'));
    const onSuccess = jest.fn();
    const onError = jest.fn();
    const client = seededClient([1, 2]);
    const { result } = await renderHook(() => useDeleteComment(POST_ID, { onSuccess, onError }), {
      wrapper: wrapperFor(client),
    });

    await act(async () => result.current.mutate(1));

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(cachedIds(client)).toEqual([1, 2]);
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('useReportComment', () => {
  test('댓글을 신고한다', async () => {
    mockReportComment.mockResolvedValueOnce(undefined);
    const { result } = await renderHook(() => useReportComment(POST_ID), {
      wrapper: wrapperFor(createClient()),
    });

    await act(async () => result.current.mutate(9));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockReportComment).toHaveBeenCalledWith(POST_ID, 9);
  });
});
