import { CHANNEL_ORDER, pickChannels, toChartSeries, xAxisTicks } from './chart-data';
import type { GraphChannel, PostDetail } from './types';

const channel = (): GraphChannel => ({
  unit: 'x',
  xAxisUnit: 'sec',
  avg: 1,
  max: 2,
  graph: [{ t: 0, v: 1 }],
});
const elevation = () => ({
  unit: 'm',
  xAxisUnit: 'm' as const,
  total_gain: 10,
  max: 20,
  graph: [{ t: 0, v: 1 }],
});

const post = (overrides: Partial<PostDetail>): PostDetail => ({
  id: 1,
  map: null,
  images: [],
  author: null,
  location: null,
  created_at: '2026-12-12T00:00:00Z',
  title: null,
  content: null,
  stats: [],
  type: null,
  device: null,
  dataSource: null,
  social: null,
  power: null,
  heart_rate: null,
  speed: null,
  cadence: null,
  pace: null,
  elevation: null,
  ...overrides,
});

describe('pickChannels', () => {
  test('채널 순서는 고정이다', () => {
    expect(CHANNEL_ORDER).toEqual(['power', 'heartRate', 'speed', 'pace', 'cadence', 'elevation']);
  });

  test('자전거 글은 power를 보여주고 pace는 뺀다', () => {
    const cycling = post({
      type: 'Cycling',
      power: channel(),
      heart_rate: channel(),
      speed: channel(),
      cadence: channel(),
      elevation: elevation(),
    });
    expect(pickChannels(cycling).map((c) => c.key)).toEqual([
      'power',
      'heartRate',
      'speed',
      'cadence',
      'elevation',
    ]);
  });

  test('러닝 글은 pace를 보여주고 power는 뺀다', () => {
    const running = post({
      type: 'Running',
      heart_rate: channel(),
      speed: channel(),
      pace: channel(),
      cadence: channel(),
      elevation: elevation(),
    });
    expect(pickChannels(running).map((c) => c.key)).toEqual([
      'heartRate',
      'speed',
      'pace',
      'cadence',
      'elevation',
    ]);
  });
});

describe('toChartSeries', () => {
  const make = (graph: GraphChannel['graph']): GraphChannel => ({ ...channel(), graph });

  test('빈 값은 바로 앞 값으로 채우고 최소, 최대를 구한다', () => {
    const series = toChartSeries(
      make([
        { t: 0, v: 100 },
        { t: 60, v: null },
        { t: 120, v: 300 },
      ]),
      { invert: false },
    );
    expect(series.points.map((p) => p.value)).toEqual([100, 100, 300]);
    expect(series.points.map((p) => p.t)).toEqual([0, 60, 120]);
    expect(series.min).toBe(100);
    expect(series.max).toBe(300);
    expect(series.toDisplay(123)).toBe(123);
  });

  test('앞 값이 없으면 다음 값으로 채운다', () => {
    const series = toChartSeries(
      make([
        { t: 0, v: null },
        { t: 60, v: 7 },
      ]),
      { invert: false },
    );
    expect(series.points.map((p) => p.value)).toEqual([7, 7]);
  });

  test('점이 하나여도 죽지 않는다', () => {
    const series = toChartSeries(make([{ t: 0, v: 5 }]), { invert: false });
    expect(series.points).toHaveLength(1);
  });

  test('모든 값이 비어 있으면 점이 없다', () => {
    const series = toChartSeries(
      make([
        { t: 0, v: null },
        { t: 60, v: null },
      ]),
      { invert: false },
    );
    expect(series.points).toEqual([]);
  });

  test('invert는 값을 뒤집고 toDisplay로 되돌린다', () => {
    const series = toChartSeries(
      make([
        { t: 0, v: 4 },
        { t: 60, v: 6 },
      ]),
      { invert: true },
    );
    expect(series.points.map((p) => p.value)).toEqual([6, 4]);
    expect(series.toDisplay(6)).toBe(4);
  });
});

describe('xAxisTicks', () => {
  const labels = (ticks: Map<number, string>) => [...ticks.entries()];

  test('초 축은 분 단위로 0, 20, 40 … 처럼 둥근 눈금을 가장 가까운 점에 붙인다', () => {
    // 0초부터 125분까지 1분마다
    const ts = Array.from({ length: 126 }, (_, i) => i * 60);
    expect(labels(xAxisTicks(ts, 'sec'))).toEqual([
      [0, '0'],
      [20, '20'],
      [40, '40'],
      [60, '60'],
      [80, '80'],
      [100, '100'],
      [120, '120'],
    ]);
  });

  test('미터 축은 km 정수 눈금이다. 점 간격이 고르지 않아도 가장 가까운 점에 붙인다', () => {
    // 0 ~ 130.5km, 점은 약 0.83km 간격(157개)
    const ts = Array.from({ length: 158 }, (_, i) => Math.round((i * 130500) / 157));
    const ticks = xAxisTicks(ts, 'm');
    expect([...ticks.values()]).toEqual(['0', '20', '40', '60', '80', '100', '120']);
    for (const [index, label] of ticks) {
      expect(Math.abs(ts[index] / 1000 - Number(label))).toBeLessThanOrEqual(0.5);
    }
  });

  test('짧은 거리도 소수 없이 1km 간격 아래로 내려가지 않는다', () => {
    const ts = [0, 800, 1600, 2400, 3200];
    expect(labels(xAxisTicks(ts, 'm'))).toEqual([
      [0, '0'],
      [1, '1'],
      [2, '2'],
      [4, '3'],
    ]);
  });

  test('눈금은 7개를 넘지 않는다', () => {
    const ts = Array.from({ length: 300 }, (_, i) => i * 60);
    // 299분 → 50분 간격(0 … 250)
    expect([...xAxisTicks(ts, 'sec').values()]).toEqual(['0', '50', '100', '150', '200', '250']);
  });

  test('단위가 없거나 점이 없으면 눈금이 없다', () => {
    expect(xAxisTicks([0, 60], null).size).toBe(0);
    expect(xAxisTicks([], 'sec').size).toBe(0);
  });

  test('점이 하나면 그 위치 하나만 붙인다', () => {
    expect(labels(xAxisTicks([0], 'sec'))).toEqual([[0, '0']]);
  });

  test('값이 유한하지 않으면 끝나지 않고 눈금 없이 돌려준다', () => {
    expect(xAxisTicks([0, Infinity], 'sec').size).toBe(0);
    expect(xAxisTicks([0, NaN], 'm').size).toBe(0);
  });
});
