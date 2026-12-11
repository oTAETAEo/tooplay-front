import { createChartCursorStore, cursorIndexFor, type ChartCursor } from './chart-cursor';

const points = [0, 60, 120, 180, 240].map((t) => ({ t, value: 1 }));

describe('cursorIndexFor', () => {
  test('가리키는 점이 없으면 null', () => {
    expect(cursorIndexFor(null, 'heartRate', points, 'sec')).toBeNull();
  });

  test('끄는 그래프 자신은 받은 점 번호를 그대로 쓴다', () => {
    const cursor: ChartCursor = {
      source: 'heartRate',
      index: 3,
      t: 180,
      unit: 'sec',
      fraction: 0.75,
    };
    expect(cursorIndexFor(cursor, 'heartRate', points, 'sec')).toBe(3);
  });

  test('가로축 단위가 같은 다른 그래프는 가장 가까운 같은 시점(t)의 점을 가리킨다', () => {
    const cursor: ChartCursor = { source: 'power', index: 10, t: 100, unit: 'sec', fraction: 0.1 };
    // 100초는 60초(1번)보다 120초(2번)에 가깝다. 비율(0.1)이 아니라 시점으로 맞춘다
    expect(cursorIndexFor(cursor, 'heartRate', points, 'sec')).toBe(2);
    expect(cursorIndexFor({ ...cursor, t: 999 }, 'heartRate', points, 'sec')).toBe(4);
    expect(cursorIndexFor({ ...cursor, t: -5 }, 'heartRate', points, 'sec')).toBe(0);
  });

  test('단위가 다르면(시간과 거리) 그래프 안 같은 비율 위치를 가리킨다', () => {
    const cursor: ChartCursor = { source: 'power', index: 1, t: 60, unit: 'sec', fraction: 0.5 };
    expect(cursorIndexFor(cursor, 'elevation', points, 'm')).toBe(2);
  });
});

describe('createChartCursorStore', () => {
  test('바꾸면 구독자에게 알리고, 같은 값이면 알리지 않는다', () => {
    const store = createChartCursorStore();
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const cursor: ChartCursor = { source: 'power', index: 1, t: 60, unit: 'sec', fraction: 0.25 };

    store.set(cursor);
    expect(store.get()).toBe(cursor);
    expect(listener).toHaveBeenCalledTimes(1);
    store.set(null);
    store.set(null);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    store.set(cursor);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
