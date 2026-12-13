import { act, renderHook } from '@testing-library/react-native';

import {
  SKELETON_DELAY_MS,
  SKELETON_MIN_VISIBLE_MS,
  useSkeletonTiming,
} from './use-skeleton-timing';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe('useSkeletonTiming', () => {
  test('불러오는 중이 아니면 바로 내용', async () => {
    const { result } = await renderHook(() => useSkeletonTiming(false));
    expect(result.current).toBe('content');
  });

  test('처음 잠깐은 빈 화면, 기다리는 시간이 지나면 스켈레톤', async () => {
    const { result } = await renderHook(() => useSkeletonTiming(true));
    expect(result.current).toBe('blank');
    await advance(SKELETON_DELAY_MS - 1);
    expect(result.current).toBe('blank');
    await advance(1);
    expect(result.current).toBe('skeleton');
  });

  test('기다리는 시간 안에 끝나면 스켈레톤을 보이지 않고 바로 내용', async () => {
    const { result, rerender } = await renderHook(
      ({ loading }: { loading: boolean }) => useSkeletonTiming(loading),
      { initialProps: { loading: true } },
    );
    await advance(SKELETON_DELAY_MS - 50);
    await rerender({ loading: false });
    expect(result.current).toBe('content');
    await advance(SKELETON_DELAY_MS);
    expect(result.current).toBe('content');
  });

  test('스켈레톤이 보였으면 곧바로 끝나도 최소 시간은 보인다', async () => {
    const { result, rerender } = await renderHook(
      ({ loading }: { loading: boolean }) => useSkeletonTiming(loading),
      { initialProps: { loading: true } },
    );
    await advance(SKELETON_DELAY_MS);
    await advance(100);
    await rerender({ loading: false });
    expect(result.current).toBe('skeleton');
    await advance(SKELETON_MIN_VISIBLE_MS - 101);
    expect(result.current).toBe('skeleton');
    await advance(1);
    expect(result.current).toBe('content');
  });

  test('최소 시간보다 오래 걸렸으면 끝나자마자 내용', async () => {
    const { result, rerender } = await renderHook(
      ({ loading }: { loading: boolean }) => useSkeletonTiming(loading),
      { initialProps: { loading: true } },
    );
    await advance(SKELETON_DELAY_MS + SKELETON_MIN_VISIBLE_MS + 100);
    await rerender({ loading: false });
    await advance(0);
    expect(result.current).toBe('content');
  });
});
