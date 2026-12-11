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

/**
 * 그래프에 그릴 점. 빈 값(null)은 바로 앞 값으로, 앞이 없으면 다음 값으로 채운다.
 * invert면 값을 `min + max - v`로 뒤집고(페이스: 낮을수록 빠르니 위로), toDisplay로 되돌린다.
 */
export function toChartSeries(
  channel: GraphChannel | ElevationChannel,
  options: { invert: boolean },
): {
  points: { value: number; t: number }[];
  toDisplay: (value: number) => number;
  min: number;
  max: number;
} {
  const known = channel.graph.filter((p) => p.v !== null);
  if (known.length === 0) return { points: [], toDisplay: (v) => v, min: 0, max: 0 };

  let last = known[0].v as number;
  const filled = channel.graph.map((p) => {
    if (p.v !== null) last = p.v;
    return { value: last, t: p.t };
  });
  const values = filled.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);

  if (!options.invert) return { points: filled, toDisplay: (v) => v, min, max };
  const flip = (v: number) => min + max - v;
  return {
    points: filled.map((p) => ({ value: flip(p.value), t: p.t })),
    toDisplay: flip,
    min,
    max,
  };
}
