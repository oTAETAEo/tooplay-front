import { act, renderHook } from '@testing-library/react-native';

import { useDebouncedValue } from './use-debounced-value';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('값이 바뀌고 delay 동안 다시 바뀌지 않아야 새 값을 돌려준다', async () => {
  const { result, rerender } = await renderHook(
    ({ value }: { value: string }) => useDebouncedValue(value, 300),
    { initialProps: { value: '' } },
  );

  for (const value of ['a', 'ab', 'abc']) {
    await rerender({ value });
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
  }
  // 마지막 변경 뒤 100ms. 아직 처음 값
  expect(result.current).toBe('');

  await act(async () => {
    jest.advanceTimersByTime(199);
  });
  expect(result.current).toBe('');

  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(result.current).toBe('abc');
});
