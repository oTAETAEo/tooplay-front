import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { ChannelKey, GraphChannel } from './types';

type XAxisUnit = GraphChannel['xAxisUnit'];

/**
 * 그래프 하나를 끌 때 모든 그래프가 함께 가리키는 시점(그라파나의 같은 시점 보기).
 * 끄는 그래프(source)는 점 번호를, 다른 그래프는 가로축 값(t)이나 비율(fraction)로 자기 점을 찾는다.
 */
export type ChartCursor = {
  source: ChannelKey;
  /** 끄는 그래프에서의 점 번호 */
  index: number;
  /** 그 점의 가로축 값(초나 미터) */
  t: number;
  unit: XAxisUnit;
  /** 그래프 폭 안 위치(0 = 왼쪽 끝, 1 = 오른쪽 끝) */
  fraction: number;
};

type ChartCursorStore = {
  get: () => ChartCursor | null;
  set: (cursor: ChartCursor | null) => void;
  subscribe: (listener: () => void) => () => void;
};

/** 손가락이 움직일 때마다 화면 전체가 아니라 구독한 그래프만 다시 그리도록 React 상태 밖에 둔다 */
export function createChartCursorStore(): ChartCursorStore {
  let cursor: ChartCursor | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => cursor,
    set: (next) => {
      if (next === cursor) return;
      cursor = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** 가로축 값이 t에 가장 가까운 점. points는 t 오름차순이다 */
function nearestByT(points: { t: number }[], t: number): number {
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (points[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(points[lo - 1].t - t) <= Math.abs(points[lo].t - t)) return lo - 1;
  return lo;
}

/** 이 그래프(key)가 지금 가리킬 점 번호. 가리키는 곳이 없으면 null */
export function cursorIndexFor(
  cursor: ChartCursor | null,
  key: ChannelKey,
  points: { t: number }[],
  unit: XAxisUnit,
): number | null {
  if (!cursor || points.length === 0) return null;
  if (cursor.source === key) return Math.min(cursor.index, points.length - 1);
  // 단위가 같으면 같은 시점(거리)으로, 다르거나 없으면 같은 비율 위치로 맞춘다
  if (unit !== null && unit === cursor.unit) return nearestByT(points, cursor.t);
  return Math.round(cursor.fraction * (points.length - 1));
}

const ChartCursorContext = createContext<ChartCursorStore | null>(null);

/** 안에 있는 그래프들이 같은 시점을 함께 가리키게 한다 */
export function ChartCursorProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createChartCursorStore);
  return <ChartCursorContext.Provider value={store}>{children}</ChartCursorContext.Provider>;
}

/** 함께 가리키는 시점과 그것을 바꾸는 함수. Provider 밖이면 이 그래프만의 저장소를 쓴다 */
export function useChartCursor(): [ChartCursor | null, (cursor: ChartCursor | null) => void] {
  const shared = useContext(ChartCursorContext);
  const [own] = useState(createChartCursorStore);
  const store = shared ?? own;
  const cursor = useSyncExternalStore(store.subscribe, store.get);
  return [cursor, store.set];
}
