import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';
import { subscribePostRemovals } from '@/shared/api/post-removal';

import { archivePost, deletePost } from './api';
import { useArchivePost, useDeletePostPermanently } from './queries';

jest.mock('./api', () => ({ archivePost: jest.fn(), deletePost: jest.fn() }));
const mockArchive = jest.mocked(archivePost);
const mockDelete = jest.mocked(deletePost);

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
});
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const removed = jest.fn();
let unsubscribe: () => void = () => undefined;
beforeEach(() => {
  jest.clearAllMocks();
  mockArchive.mockReset().mockResolvedValue(undefined);
  mockDelete.mockReset().mockResolvedValue(undefined);
  unsubscribe = subscribePostRemovals(removed);
});
afterEach(() => {
  unsubscribe();
  client.clear();
});

describe('useArchivePost', () => {
  test('아카이브하고 목록에서 빠졌다고 알린다', async () => {
    const { result } = await renderHook(() => useArchivePost(), { wrapper: Wrapper });

    await act(() => result.current.mutateAsync(5));

    expect(mockArchive).toHaveBeenCalledWith(5);
    expect(removed).toHaveBeenCalledWith(5);
  });

  test('실패하면 알리지 않는다', async () => {
    mockArchive.mockRejectedValue(new ApiError(404, 'POST_005', 'x'));
    const { result } = await renderHook(() => useArchivePost(), { wrapper: Wrapper });

    await act(() => expect(result.current.mutateAsync(5)).rejects.toBeInstanceOf(ApiError));

    expect(removed).not.toHaveBeenCalled();
  });
});

describe('useDeletePostPermanently', () => {
  test('아카이브한 다음 삭제하고 한 번 알린다', async () => {
    const { result } = await renderHook(() => useDeletePostPermanently(), { wrapper: Wrapper });

    await act(() => result.current.mutateAsync(5));

    expect(mockArchive).toHaveBeenCalledWith(5);
    expect(mockDelete).toHaveBeenCalledWith(5);
    expect(mockArchive.mock.invocationCallOrder[0]).toBeLessThan(
      mockDelete.mock.invocationCallOrder[0]!,
    );
    expect(removed).toHaveBeenCalledTimes(1);
  });

  test('이미 아카이브된 글(POST_024)이면 그대로 삭제한다', async () => {
    mockArchive.mockRejectedValue(new ApiError(400, 'POST_024', 'x'));
    const { result } = await renderHook(() => useDeletePostPermanently(), { wrapper: Wrapper });

    await act(() => result.current.mutateAsync(5));

    expect(mockDelete).toHaveBeenCalledWith(5);
    expect(removed).toHaveBeenCalledWith(5);
  });

  test('아카이브는 됐는데 삭제가 실패하면 목록에서는 빼고 에러를 낸다', async () => {
    mockDelete.mockRejectedValue(new ApiError(500, 'G001', 'x'));
    const { result } = await renderHook(() => useDeletePostPermanently(), { wrapper: Wrapper });

    await act(() => expect(result.current.mutateAsync(5)).rejects.toBeInstanceOf(ApiError));

    expect(removed).toHaveBeenCalledWith(5);
  });

  test('아카이브가 다른 이유로 실패하면 삭제하지 않고 알리지 않는다', async () => {
    mockArchive.mockRejectedValue(new ApiError(404, 'POST_005', 'x'));
    const { result } = await renderHook(() => useDeletePostPermanently(), { wrapper: Wrapper });

    await act(() => expect(result.current.mutateAsync(5)).rejects.toBeInstanceOf(ApiError));

    expect(mockDelete).not.toHaveBeenCalled();
    expect(removed).not.toHaveBeenCalled();
  });
});
