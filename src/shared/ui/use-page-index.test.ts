import { act, renderHook } from '@testing-library/react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import { usePageIndex } from './use-page-index';

const scrolledTo = (x: number) =>
  ({ nativeEvent: { contentOffset: { x, y: 0 } } }) as NativeSyntheticEvent<NativeScrollEvent>;

describe('usePageIndex', () => {
  test('처음은 0번째 장이다', async () => {
    const { result } = await renderHook(() => usePageIndex(360));
    expect(result.current.index).toBe(0);
  });

  test('멈춘 위치를 장 폭으로 나눠 반올림한다', async () => {
    const { result } = await renderHook(() => usePageIndex(360));
    await act(async () => result.current.onMomentumScrollEnd(scrolledTo(720)));
    expect(result.current.index).toBe(2);
    await act(async () => result.current.onMomentumScrollEnd(scrolledTo(370)));
    expect(result.current.index).toBe(1);
  });

  test('폭을 아직 모르면(0) 바꾸지 않는다', async () => {
    const { result } = await renderHook(() => usePageIndex(0));
    await act(async () => result.current.onMomentumScrollEnd(scrolledTo(100)));
    expect(result.current.index).toBe(0);
  });
});
