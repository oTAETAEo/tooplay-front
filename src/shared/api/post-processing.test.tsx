import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { subscribePostEdits } from '@/shared/entities/post';

import { api, ApiError } from './client';
import {
  getPostProcessingStatus,
  trackPostProcessing,
  untrackPostProcessing,
  usePostProcessingWatcher,
  usePostsInProcessing,
} from './post-processing';

jest.mock('./client', () => ({
  ...jest.requireActual('./client'),
  api: { get: jest.fn() },
}));
const mockGet = jest.mocked(api.get);

const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const status = (postId: number, value: 'READY' | 'PROCESSING' | 'FAILED') => ({
  postId,
  status: value,
  pollAfterSeconds: 2,
});

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  [1, 2, 3].forEach(untrackPostProcessing);
  client.clear();
  jest.useRealTimers();
});

describe('처리 중인 글', () => {
  test('상태는 /api/v1/post/{postId}/processing-status', async () => {
    await getPostProcessingStatus(5);

    expect(mockGet).toHaveBeenCalledWith('/api/v1/post/5/processing-status');
  });

  test('기억한 글 id를 순서대로 돌려주고, 같은 글은 한 번만 둔다', async () => {
    const { result } = await renderHook(() => usePostsInProcessing());

    await act(() => {
      trackPostProcessing(1);
      trackPostProcessing(2);
      trackPostProcessing(1);
    });
    expect(result.current).toEqual([1, 2]);

    await act(() => untrackPostProcessing(1));
    expect(result.current).toEqual([2]);
  });

  test('처리 중이면 pollAfterSeconds 뒤에 다시 묻고, READY면 목록에서 빼고 글이 바뀌었다고 알린다', async () => {
    jest.useFakeTimers();
    const edited = jest.fn();
    const unsubscribe = subscribePostEdits(edited);
    const onFailed = jest.fn();
    mockGet
      .mockResolvedValueOnce(status(1, 'PROCESSING'))
      .mockResolvedValueOnce(status(1, 'READY'));
    trackPostProcessing(1);

    const { result } = await renderHook(
      () => {
        usePostProcessingWatcher(onFailed);
        return usePostsInProcessing();
      },
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(1));
    expect(result.current).toEqual([1]);

    await act(() => jest.advanceTimersByTime(2000));

    await waitFor(() => expect(result.current).toEqual([]));
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(edited).toHaveBeenCalledWith(1);
    expect(onFailed).not.toHaveBeenCalled();
    unsubscribe();
  });

  test('FAILED면 목록에서 빼고 실패를 알린다', async () => {
    const edited = jest.fn();
    const unsubscribe = subscribePostEdits(edited);
    const onFailed = jest.fn();
    mockGet.mockResolvedValueOnce(status(2, 'FAILED'));
    trackPostProcessing(2);

    const { result } = await renderHook(
      () => {
        usePostProcessingWatcher(onFailed);
        return usePostsInProcessing();
      },
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current).toEqual([]));
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledWith(2);
    expect(edited).toHaveBeenCalledWith(2);
    unsubscribe();
  });

  test('상태를 묻다 실패하면 목록에 남겨 두고 다시 묻는다', async () => {
    jest.useFakeTimers();
    const onFailed = jest.fn();
    mockGet
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'network'))
      .mockResolvedValueOnce(status(3, 'READY'));
    trackPostProcessing(3);

    const { result } = await renderHook(
      () => {
        usePostProcessingWatcher(onFailed);
        return usePostsInProcessing();
      },
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(1));
    expect(result.current).toEqual([3]);

    await act(() => jest.advanceTimersByTime(2000));

    await waitFor(() => expect(result.current).toEqual([]));
    expect(onFailed).not.toHaveBeenCalled();
  });
});
