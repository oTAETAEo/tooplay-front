import { decodePolyline, encodePolyline } from './polyline';

// Google polyline 문서의 예제
const GOOGLE_SAMPLE = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';

describe('polyline', () => {
  test('인코딩된 경로를 위경도 목록으로 푼다(정밀도 5)', () => {
    expect(decodePolyline(GOOGLE_SAMPLE)).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
  });

  test('위경도 목록을 다시 같은 문자열로 인코딩한다', () => {
    expect(encodePolyline(decodePolyline(GOOGLE_SAMPLE))).toBe(GOOGLE_SAMPLE);
  });
});
