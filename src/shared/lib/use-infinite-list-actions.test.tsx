import { act, renderHook } from '@testing-library/react-native';

import { useInfiniteListActions } from './use-infinite-list-actions';

const ok = { isError: false, error: null };
const failed = { isError: true, error: new Error('x') };

const makeList = (overrides: Partial<Parameters<typeof useInfiniteListActions>[0]> = {}) => ({
  hasNextPage: true,
  isFetchingNextPage: false,
  fetchNextPage: jest.fn().mockResolvedValue(ok),
  refetch: jest.fn().mockResolvedValue(ok),
  ...overrides,
});

test('다음 쪽이 있고 받는 중이 아닐 때만 끝에서 더 받고, 실패하면 알린다', async () => {
  const onError = jest.fn();
  const list = makeList({ fetchNextPage: jest.fn().mockResolvedValue(failed) });
  const { result } = await renderHook(() => useInfiniteListActions(list, onError));

  await act(async () => result.current.loadMore());

  expect(list.fetchNextPage).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith(failed.error);

  const busy = makeList({ isFetchingNextPage: true });
  const last = makeList({ hasNextPage: false });
  const busyHook = await renderHook(() => useInfiniteListActions(busy, onError));
  const lastHook = await renderHook(() => useInfiniteListActions(last, onError));
  busyHook.result.current.loadMore();
  lastHook.result.current.loadMore();
  expect(busy.fetchNextPage).not.toHaveBeenCalled();
  expect(last.fetchNextPage).not.toHaveBeenCalled();
});

test('당기면 새로고침 표시를 켜고, 다시 받으면 끈다', async () => {
  let finish: (value: typeof ok) => void = () => {};
  const list = makeList({ refetch: jest.fn(() => new Promise((resolve) => (finish = resolve))) });
  const { result } = await renderHook(() => useInfiniteListActions(list, jest.fn()));

  await act(async () => result.current.pullToRefresh());
  expect(result.current.pulling).toBe(true);

  await act(async () => finish(ok));
  expect(result.current.pulling).toBe(false);
});
