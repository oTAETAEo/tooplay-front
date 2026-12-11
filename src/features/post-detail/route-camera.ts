import type { LatLng } from '@/shared/lib/polyline';

/** Mapbox 지도 한 장(확대 0)의 한 변(pt). 확대가 1 오를 때마다 두 배가 된다 */
const WORLD_SIZE = 512;

type Padding = { top: number; right: number; bottom: number; left: number };

/** 위도를 메르카토르 세로 위치(0 = 북쪽 끝, 1 = 남쪽 끝)로 바꾼다 */
function mercatorY(lat: number): number {
  const sin = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

/**
 * 점들이 width × height에서 여백을 뺀 칸에 꼭 맞는 확대 단계. 점이 하나이거나 한 줄로 겹치면 Infinity다.
 * 카메라의 확대 한도(maxZoomLevel)는 사람이 손으로 확대하는 것까지 막아서, 처음 맞출 확대를 직접 계산해 넘친 경우만 줄인다.
 */
export function fitZoom(points: LatLng[], width: number, height: number, padding: Padding): number {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const spanX = (Math.max(...lngs) - Math.min(...lngs)) / 360;
  const spanY = mercatorY(Math.min(...lats)) - mercatorY(Math.max(...lats));
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;
  const zoomX = spanX > 0 ? Math.log2(innerW / (spanX * WORLD_SIZE)) : Infinity;
  const zoomY = spanY > 0 ? Math.log2(innerH / (spanY * WORLD_SIZE)) : Infinity;
  return Math.min(zoomX, zoomY);
}
