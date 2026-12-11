import { fitZoom } from './route-camera';

const PADDING = { top: 48, right: 48, bottom: 48, left: 48 };

describe('fitZoom', () => {
  test('경로가 여백 안 칸에 꼭 맞는 확대 단계를 돌려준다(Mapbox 타일 512 기준)', () => {
    // 경도 0.8도가 264pt 폭에 맞는다: log2(264 / (0.8 / 360 × 512)) ≈ 7.86. 위도 쪽(≈ 8.52)보다 작다
    const zoom = fitZoom(
      [
        { lat: 37.5, lng: 126.9 },
        { lat: 37.9, lng: 127.7 },
      ],
      360,
      360,
      PADDING,
    );
    expect(zoom).toBeCloseTo(7.86, 1);
  });

  test('점이 하나면 끝없이 확대되니 Infinity다', () => {
    expect(fitZoom([{ lat: 37.5, lng: 126.9 }], 360, 360, PADDING)).toBe(Infinity);
  });
});
