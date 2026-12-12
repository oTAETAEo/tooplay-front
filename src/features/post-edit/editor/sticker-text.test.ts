import { i18n, setupI18n } from '@/shared/i18n';

import type { PostWorkout } from '../types';
import { availableStickers, stickerLines } from './sticker-text';

beforeAll(() => setupI18n('ko'));

const t = i18n.t.bind(i18n);
const cycling: PostWorkout = {
  type: 'Cycling',
  distanceKm: 42.5,
  movingTimeSec: 4350,
  elevGainM: 334,
  avgPaceMinPerKm: null,
  route: [
    { lat: 37.5, lng: 127 },
    { lat: 37.6, lng: 127.1 },
  ],
};

describe('stickerLines', () => {
  test('사이클링 카드는 거리, 운동 시간, 고도', () => {
    expect(stickerLines(cycling, t)).toEqual({
      card: [
        { label: '거리', value: '42.5', unit: 'km' },
        { label: '운동 시간', value: '1:12:30', unit: null },
        { label: '고도', value: '334', unit: 'm' },
      ],
      distance: { value: '42.5', unit: 'km' },
    });
  });

  test('러닝 카드는 고도 대신 평균 페이스', () => {
    const running = { ...cycling, type: 'Running' as const, avgPaceMinPerKm: 5.5 };
    expect(stickerLines(running, t).card[2]).toEqual({
      label: '평균 페이스',
      value: `5'30"`,
      unit: '/km',
    });
  });

  test('값이 없는 칸은 빼고 거리가 없으면 큰 거리는 null', () => {
    const lines = stickerLines({ ...cycling, distanceKm: null, elevGainM: null }, t);
    expect(lines.card.map((line) => line.label)).toEqual(['운동 시간']);
    expect(lines.distance).toBeNull();
  });
});

describe('availableStickers', () => {
  test('기록이 없으면 스티커가 없다', () => {
    expect(availableStickers(undefined)).toEqual([]);
  });

  test('모두 있으면 카드, 경로, 큰 거리', () => {
    expect(availableStickers(cycling)).toEqual(['card', 'route', 'distance']);
  });

  test('경로가 없으면 경로를, 거리가 없으면 큰 거리를 뺀다', () => {
    expect(availableStickers({ ...cycling, route: null })).toEqual(['card', 'distance']);
    expect(availableStickers({ ...cycling, distanceKm: null })).toEqual(['card', 'route']);
  });

  test('카드에 넣을 값이 하나도 없으면 스티커가 없다', () => {
    expect(
      availableStickers({
        ...cycling,
        distanceKm: null,
        movingTimeSec: null,
        elevGainM: null,
        route: null,
      }),
    ).toEqual([]);
  });
});
