import { CHANNEL_ORDER, pickChannels, toChartSeries } from './chart-data';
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
