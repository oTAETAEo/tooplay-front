import { i18n, setupI18n } from '@/shared/i18n';

import type { PostWorkout } from '../types';
import {
  availableStickers,
  fitRoute,
  fitScale,
  stickerContent,
  stickerLines,
} from './sticker-text';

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

describe('fitRoute', () => {
  test('경로를 상자 안에 비율을 지켜 맞추고 가운데에 둔다', () => {
    const points = fitRoute(
      [
        { lat: 0, lng: 0 },
        { lat: 0, lng: 2 },
        { lat: 1, lng: 2 },
      ],
      { width: 100, height: 100 },
    );
    points.forEach((p) => {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(100);
    });
    // 가로가 더 길어 너비를 채우고, 북쪽(lat 큼)이 위
    expect(points[0].x).toBeCloseTo(0);
    expect(points[1].x).toBeCloseTo(100);
    expect(points[2].y).toBeLessThan(points[1].y);
    expect(points[0].y).toBeCloseTo(points[1].y);
  });

  test('한 점에 모인 경로는 가운데 한 점이 된다', () => {
    const points = fitRoute(
      [
        { lat: 1, lng: 1 },
        { lat: 1, lng: 1 },
      ],
      { width: 80, height: 40 },
    );
    expect(points[0]).toEqual({ x: 40, y: 20 });
  });
});

describe('fitScale', () => {
  test('칸에 들어가면 줄이지 않는다', () => {
    expect(fitScale(60, 80)).toBe(1);
  });
  test('넘치면 칸 너비에 맞게 줄인다', () => {
    expect(fitScale(100, 80)).toBeCloseTo(0.8);
  });
  test('빈 글자는 그대로 둔다', () => {
    expect(fitScale(0, 80)).toBe(1);
  });
});

describe('stickerContent', () => {
  // 숫자와 단위를 코드에서 이어 붙이지 않고 문구 파일의 보간 키로 만든다(언어마다 어순을 바꿀 수 있게)
  test('경로 스티커 아래 거리 글자는 문구 파일로 만든다', () => {
    expect(stickerContent(cycling, t).distanceText).toBe('42.5 km');
  });

  test('거리가 없으면 거리 글자도 없다', () => {
    expect(stickerContent({ ...cycling, distanceKm: null }, t).distanceText).toBeNull();
  });
});
