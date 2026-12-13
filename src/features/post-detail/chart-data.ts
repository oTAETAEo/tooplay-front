import type { ChannelKey, ElevationChannel, GraphChannel, PostDetail } from './types';

export const CHANNEL_ORDER: ChannelKey[] = [
  'power',
  'heartRate',
  'speed',
  'pace',
  'cadence',
  'elevation',
];

/** 값이 있는 채널만 정해진 순서로 돌려준다. */
export function pickChannels(
  post: PostDetail,
): { key: ChannelKey; channel: GraphChannel | ElevationChannel }[] {
  const channels: Record<ChannelKey, GraphChannel | ElevationChannel | null> = {
    power: post.power,
    heartRate: post.heart_rate,
    speed: post.speed,
    pace: post.pace,
    cadence: post.cadence,
    elevation: post.elevation,
  };
  return CHANNEL_ORDER.flatMap((key) => {
    const channel = channels[key];
    return channel ? [{ key, channel }] : [];
  });
}

/** 그래프에 그릴 점. 빈 값(null)은 바로 앞 값으로, 앞이 없으면 다음 값으로 채운다 */
export function toChartSeries(channel: GraphChannel | ElevationChannel): {
  points: { value: number; t: number }[];
  min: number;
  max: number;
} {
  const known = channel.graph.filter((p) => p.v !== null);
  if (known.length === 0) return { points: [], min: 0, max: 0 };

  let last = known[0].v as number;
  const points = channel.graph.map((p) => {
    if (p.v !== null) last = p.v;
    return { value: last, t: p.t };
  });
  const values = points.map((p) => p.value);
  return { points, min: Math.min(...values), max: Math.max(...values) };
}

/** 가로축 눈금 최대 개수(시안: 0, 20 … 120의 7개) */
const MAX_X_TICKS = 7;
/** 축 위치(초, 미터)를 화면 단위(분, km)로 바꾸는 나눗수 */
const X_AXIS_SCALE = { sec: 60, m: 1000 } as const;

/** 1, 2, 5 × 10^k(1 이상, 정수) 중 눈금이 MAX_X_TICKS개 이하가 되는 가장 작은 간격 */
function xTickStep(min: number, max: number): number {
  const count = (step: number) => Math.floor(max / step) - Math.ceil(min / step) + 1;
  for (let base = 1; ; base *= 10) {
    const step = [1, 2, 5].map((u) => u * base).find((s) => count(s) <= MAX_X_TICKS);
    if (step !== undefined) return step;
  }
}

/**
 * 가로축 글자. 둥근 눈금 값(분이나 km: 0, 20, 40 …)을 그 값에 가장 가까운 점에 붙인다.
 * 그래프 글자는 점마다 붙으므로 점 번호 → 글자로 돌려준다. ts는 시작부터의 초 또는 미터(오름차순).
 */
export function xAxisTicks(ts: number[], xAxisUnit: 'sec' | 'm' | null): Map<number, string> {
  const ticks = new Map<number, string>();
  if (!xAxisUnit || ts.length === 0) return ticks;
  const values = ts.map((t) => t / X_AXIS_SCALE[xAxisUnit]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  // NaN, Infinity면 눈금 간격 찾기가 끝나지 않는다
  if (!Number.isFinite(min) || !Number.isFinite(max)) return ticks;
  const step = xTickStep(min, max);

  for (let tick = Math.ceil(min / step) * step; tick <= max; tick += step) {
    let nearest = 0;
    values.forEach((v, i) => {
      if (Math.abs(v - tick) < Math.abs(values[nearest] - tick)) nearest = i;
    });
    if (!ticks.has(nearest)) ticks.set(nearest, String(tick));
  }
  // 한 점뿐이라 둥근 눈금이 없으면(예: 0.6분) 그 위치를 그대로 쓴다
  if (ticks.size === 0) ticks.set(0, String(Math.round(values[0])));
  return ticks;
}

/** 1, 2, 5 × 10^k 중 raw 이상인 가장 작은 눈금 간격 */
export function niceStep(raw: number): number {
  if (raw <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 5, 10].find((u) => u * base >= raw) ?? 10;
  return unit * base;
}

/**
 * 값의 범위를 눈금에 맞춰 넓힌다(y축 칸 수는 targetSections 근처). 그래프는 lo에서 시작한다(yAxisOffset).
 * 글자를 정수로 보여 주는 채널은 minStep 1로 둬서 "12, 13, 13"처럼 겹치지 않게 한다.
 */
export function niceDomain(min: number, max: number, minStep: number, targetSections: number) {
  const step = Math.max(niceStep((max - min) / targetSections), minStep);
  const lo = Math.floor(min / step) * step;
  const hi = Math.max(Math.ceil(max / step) * step, lo + step);
  return { lo, hi, step, sections: Math.round((hi - lo) / step) };
}
