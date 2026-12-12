import {
  MAX_URL_LENGTH,
  MAX_ZOOM,
  buildStaticMapUrl,
  fitViewport,
  placeMarkerLabel,
  separateMarkerLabels,
  projectToImage,
} from './map-image';
import { decodePolyline, encodePolyline, type LatLng } from '@/shared/lib/polyline';

// Google polyline 문서의 예제
const GOOGLE_SAMPLE = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
const SIZE = { width: 360, height: 360 };
const config = { token: 'pk.test', style: 'mapbox/streets-v12', darkStyle: 'mapbox/dark-v11' };

describe('fitViewport', () => {
  const a = { lat: 37.5, lng: 127.0 };
  const b = { lat: 37.6, lng: 127.1 };

  test('두 점의 Mercator 가운데를 중심으로 한다', () => {
    const { center } = fitViewport([a, b], SIZE, 40);

    expect(center.lng).toBeCloseTo(127.05, 6);
    // Mercator에서 위도 간격은 북쪽이 더 넓어서 가운데가 산술 평균보다 조금 북쪽이다
    expect(center.lat).toBeGreaterThan(37.55);
    expect(center.lat).toBeLessThan(37.551);
  });

  test('모든 점이 여백 안에 들어오고, 한 축은 여백 경계에 닿는다', () => {
    const viewport = fitViewport([a, b], SIZE, 40);
    const projected = [a, b].map((p) => projectToImage(p, viewport, SIZE));

    for (const { x, y } of projected) {
      expect(x).toBeGreaterThanOrEqual(39);
      expect(x).toBeLessThanOrEqual(321);
      expect(y).toBeGreaterThanOrEqual(39);
      expect(y).toBeLessThanOrEqual(321);
    }
    const coords = projected.flatMap(({ x, y }) => [x, y]);
    const touches = coords.some((v) => Math.abs(v - 40) < 1 || Math.abs(v - 320) < 1);
    expect(touches).toBe(true);
  });

  test('점이 하나이거나 모두 같은 점이면 최대 확대에서 멈추고 NaN이 없다', () => {
    for (const points of [[a], [a, a]]) {
      const viewport = fitViewport(points, SIZE, 40);
      expect(viewport.zoom).toBe(MAX_ZOOM);
      expect(viewport.center.lat).toBeCloseTo(a.lat, 6);
      expect(viewport.center.lng).toBeCloseTo(a.lng, 6);
    }
  });

  test('중심점은 이미지 한가운데로 옮겨진다', () => {
    const viewport = fitViewport([a, b], SIZE, 40);

    const { x, y } = projectToImage(viewport.center, viewport, SIZE);

    expect(x).toBeCloseTo(180, 6);
    expect(y).toBeCloseTo(180, 6);
  });
});

describe('buildStaticMapUrl', () => {
  test('스타일, 경로선, 중심과 확대, 크기(@2x), 토큰을 담는다', () => {
    const viewport = { center: { lat: 37.55, lng: 127.05 }, zoom: 12.5 };

    const url = buildStaticMapUrl({
      config,
      scheme: 'light',
      encodedPolyline: GOOGLE_SAMPLE,
      viewport,
      size: SIZE,
      strokeColor: '#FF5917',
    });

    expect(url).toBe(
      'https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/' +
        `path-4+FF5917-1(${encodeURIComponent(GOOGLE_SAMPLE)})` +
        '/127.05,37.55,12.5/360x360@2x?access_token=pk.test',
    );
  });

  test('다크 모드면 어두운 지도 스타일을 쓴다', () => {
    const url = buildStaticMapUrl({
      config,
      scheme: 'dark',
      encodedPolyline: GOOGLE_SAMPLE,
      viewport: { center: { lat: 37.55, lng: 127.05 }, zoom: 12.5 },
      size: SIZE,
      strokeColor: '#FF5917',
    });

    expect(url.startsWith('https://api.mapbox.com/styles/v1/mapbox/dark-v11/static/')).toBe(true);
  });

  test('주소가 너무 길면 점을 솎아 길이 제한 안으로 만들고, 처음과 끝 점은 남긴다', () => {
    const points: LatLng[] = Array.from({ length: 3000 }, (_, i) => ({
      lat: 37.5 + Math.sin(i / 7) * 0.05 + i * 0.00003,
      lng: 127 + Math.cos(i / 5) * 0.05 + i * 0.00004,
    }));
    const encoded = encodePolyline(points);
    const viewport = fitViewport(points, SIZE, 40);

    const url = buildStaticMapUrl({
      config,
      scheme: 'light',
      encodedPolyline: encoded,
      viewport,
      size: SIZE,
      strokeColor: '#FF5917',
    });

    expect(url.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
    const path = decodeURIComponent(url.match(/path-[^(]+\((.*)\)\//)?.[1] ?? '');
    const kept = decodePolyline(path);
    expect(kept[0]).toEqual(decodePolyline(encoded)[0]);
    expect(kept.at(-1)).toEqual(decodePolyline(encoded).at(-1));
  });
});

describe('placeMarkerLabel', () => {
  const base = { labelWidth: 60, mapWidth: 360, gap: 12, margin: 4 };

  test('자리가 있으면 원하는 쪽에 붙인다', () => {
    expect(placeMarkerLabel({ ...base, x: 180, side: 'left' })).toBe(180 - 12 - 60);
    expect(placeMarkerLabel({ ...base, x: 180, side: 'right' })).toBe(180 + 12);
  });

  test('왼쪽 가장자리에 가까우면 오른쪽으로 뒤집는다', () => {
    expect(placeMarkerLabel({ ...base, x: 40, side: 'left' })).toBe(40 + 12);
  });

  test('오른쪽 가장자리에 가까우면 왼쪽으로 뒤집는다', () => {
    expect(placeMarkerLabel({ ...base, x: 340, side: 'right' })).toBe(340 - 12 - 60);
  });

  test('양쪽 모두 자리가 없으면 이미지 안쪽 끝에 붙인다', () => {
    const narrow = { ...base, mapWidth: 100 };

    expect(placeMarkerLabel({ ...narrow, x: 50, side: 'left' })).toBe(4);
    expect(placeMarkerLabel({ ...narrow, x: 50, side: 'right' })).toBe(100 - 4 - 60);
  });
});

describe('separateMarkerLabels', () => {
  const options = { spacing: 4, mapHeight: 360, margin: 4 };
  const box = (left: number, centerY: number) => ({ left, centerY, width: 60, height: 20 });

  test('겹치지 않으면 그대로 둔다', () => {
    expect(separateMarkerLabels(box(10, 100), box(10, 200), options)).toEqual([100, 200]);
    expect(separateMarkerLabels(box(10, 100), box(200, 100), options)).toEqual([100, 100]);
  });

  test('겹치면 위에 있던 꼬리표는 위로, 아래 꼬리표는 아래로 벌린다', () => {
    const [a, b] = separateMarkerLabels(box(10, 100), box(20, 110), options);

    expect(a).toBe(105 - 12);
    expect(b).toBe(105 + 12);
  });

  test('세로 위치가 같으면 첫 번째 꼬리표를 위에 둔다', () => {
    expect(separateMarkerLabels(box(10, 100), box(10, 100), options)).toEqual([88, 112]);
  });

  test('벌려도 이미지 위아래 밖으로 나가지 않는다', () => {
    const [a, b] = separateMarkerLabels(box(10, 10), box(10, 12), options);

    expect(a).toBe(4 + 10);
    expect(b).toBe(4 + 10 + 24);
  });
});
