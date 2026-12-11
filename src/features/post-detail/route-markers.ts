import type { LatLng } from '@/shared/lib/polyline';

export type MarkerKind = 'start' | 'finish';
/** 꼬리표가 원의 어느 쪽에 붙는지 */
export type MarkerLabelSide = 'left' | 'right';
/** 출발과 도착이 겹칠 때 꼬리표를 위아래로 벌리는 방향 */
export type MarkerLabelShift = 'none' | 'up' | 'down';
export type RouteMarker = {
  kind: MarkerKind;
  point: LatLng;
  side: MarkerLabelSide;
  shift: MarkerLabelShift;
};

/** 경로 폭(경도, 위도)에서 이 비율 안에 있으면 출발과 도착이 가깝다고 본다(왕복 경로) */
const CLOSE_RATIO = 0.15;

/**
 * 출발·도착 표시와 꼬리표 자리. 움직이는 지도에서는 화면 좌표를 미리 알 수 없어 경로 범위로 정한다.
 * 꼬리표는 경로 가운데 쪽에 붙인다. 처음 카메라가 경로 둘레에 여백을 두므로 가장자리에서 잘리지 않는다.
 * 출발과 도착이 가까우면 같은 쪽에 두고 START는 위, FINISH는 아래로 벌린다(피드 지도와 같은 방식).
 */
export function routeMarkers(
  start: LatLng | null,
  end: LatLng | null,
  route: LatLng[],
): RouteMarker[] {
  const area = route.length > 0 ? route : [start, end].filter((p): p is LatLng => p !== null);
  const lngs = area.map((p) => p.lng);
  const lats = area.map((p) => p.lat);
  const west = Math.min(...lngs);
  const east = Math.max(...lngs);
  const lngSpan = east - west;
  const latSpan = Math.max(...lats) - Math.min(...lats);
  const centerLng = (west + east) / 2;

  // 경로 폭이 없으면 피드처럼 왼쪽에 붙인다
  const inward = (p: LatLng): MarkerLabelSide =>
    lngSpan > 0 && p.lng < centerLng ? 'right' : 'left';

  const close =
    start !== null &&
    end !== null &&
    Math.abs(start.lng - end.lng) <= lngSpan * CLOSE_RATIO &&
    Math.abs(start.lat - end.lat) <= latSpan * CLOSE_RATIO;

  const markers: RouteMarker[] = [];
  if (start) {
    markers.push({
      kind: 'start',
      point: start,
      side: inward(start),
      shift: close ? 'up' : 'none',
    });
  }
  if (end) {
    markers.push({
      kind: 'finish',
      point: end,
      side: close && start ? inward(start) : inward(end),
      shift: close ? 'down' : 'none',
    });
  }
  return markers;
}
