/**
 * 피드의 경로 지도. Mapbox Static Images API로 경로선이 그려진 지도 이미지를 받는다(ADR-0007).
 * 지도 중심과 확대 수준을 앱이 직접 계산하므로, START/FINISH 표시를 이미지 위 정확한 위치에 겹칠 수 있다.
 * Mapbox 정적 이미지는 512px 타일 기준의 Web Mercator다.
 */
import { decodePolyline, encodePolyline, type LatLng } from '@/shared/lib/polyline';
import { mapStyleFor, type MapboxConfig } from '@/shared/lib/mapbox';
import type { ColorSchemeName } from '@/shared/theme';

export type MapViewport = { center: LatLng; zoom: number };
export type MapSize = { width: number; height: number };

/** 짧은 경로나 점 하나를 지나치게 확대하지 않는다 */
export const MAX_ZOOM = 16;
/** Mapbox 문서의 요청 주소 길이 제한 */
export const MAX_URL_LENGTH = 8192;

const TILE_SIZE = 512;
const MAX_LAT = 85.0511;
/** 경로선 굵기(px)와 불투명도 */
const STROKE_WIDTH = 4;
const STROKE_OPACITY = 1;

/** 확대 수준 0에서의 세계 좌표(px) */
function toWorld({ lat, lng }: LatLng) {
  const clamped = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
  const phi = (clamped * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * TILE_SIZE,
    y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * TILE_SIZE,
  };
}

function fromWorld({ x, y }: { x: number; y: number }): LatLng {
  const n = Math.PI - (2 * Math.PI * y) / TILE_SIZE;
  return {
    lat: (180 / Math.PI) * Math.atan(Math.sinh(n)),
    lng: (x / TILE_SIZE) * 360 - 180,
  };
}

const round = (value: number, digits: number) => Number(value.toFixed(digits));

/** 모든 점이 여백(padding) 안에 들어오는 중심과 확대 수준. 반올림한 값을 돌려준다. */
export function fitViewport(points: LatLng[], size: MapSize, padding: number): MapViewport {
  const world = points.map(toWorld);
  const xs = world.map((p) => p.x);
  const ys = world.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const dx = maxX - minX;
  const dy = maxY - minY;

  const scales = [
    dx > 0 ? (size.width - 2 * padding) / dx : Infinity,
    dy > 0 ? (size.height - 2 * padding) / dy : Infinity,
  ];
  const scale = Math.min(...scales);
  const zoom = Number.isFinite(scale) ? Math.min(MAX_ZOOM, Math.log2(scale)) : MAX_ZOOM;
  const center = fromWorld({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 });

  return {
    center: { lat: round(center.lat, 6), lng: round(center.lng, 6) },
    // 올림하면 경로가 여백을 넘을 수 있어 내림한다
    zoom: Math.floor(zoom * 100) / 100,
  };
}

/** 위경도를 이미지 안의 위치(dp)로 옮긴다. 이미지와 같은 viewport를 써야 겹친다. */
export function projectToImage(point: LatLng, viewport: MapViewport, size: MapSize) {
  const scale = 2 ** viewport.zoom;
  const p = toWorld(point);
  const c = toWorld(viewport.center);
  return {
    x: (p.x - c.x) * scale + size.width / 2,
    y: (p.y - c.y) * scale + size.height / 2,
  };
}

/**
 * 출발·도착 꼬리표의 왼쪽 위치(dp). 원하는 쪽(side)에 자리가 없으면 반대쪽에 붙이고,
 * 양쪽 모두 없으면 이미지 안쪽 끝에 붙여서 꼬리표가 이미지 밖으로 잘리지 않게 한다.
 */
export function placeMarkerLabel({
  x,
  labelWidth,
  mapWidth,
  side,
  gap,
  margin,
}: {
  /** 점의 가로 위치 */
  x: number;
  labelWidth: number;
  mapWidth: number;
  side: 'left' | 'right';
  /** 점 가운데와 꼬리표 사이 거리 */
  gap: number;
  /** 이미지 가장자리와 꼬리표 사이 최소 여백 */
  margin: number;
}): number {
  const min = margin;
  const max = mapWidth - margin - labelWidth;
  const left = x - gap - labelWidth;
  const right = x + gap;
  const [preferred, other] = side === 'left' ? [left, right] : [right, left];
  const fits = (value: number) => value >= min && value <= max;

  if (fits(preferred)) return preferred;
  if (fits(other)) return other;
  return Math.max(min, Math.min(max, preferred));
}

type LabelBox = { left: number; centerY: number; width: number; height: number };

/**
 * 출발점과 도착점이 가까우면 두 꼬리표가 겹친다. 겹칠 때만 위에 있던 꼬리표는 위로,
 * 아래 꼬리표는 아래로 벌려 spacing만큼 띄운다. 돌려주는 값은 두 꼬리표의 세로 가운데(dp)다.
 */
export function separateMarkerLabels(
  a: LabelBox,
  b: LabelBox,
  { spacing, mapHeight, margin }: { spacing: number; mapHeight: number; margin: number },
): [number, number] {
  const overlapsX = a.left < b.left + b.width && b.left < a.left + a.width;
  const distance = (a.height + b.height) / 2 + spacing;
  if (!overlapsX || Math.abs(a.centerY - b.centerY) >= distance) return [a.centerY, b.centerY];

  const aOnTop = a.centerY <= b.centerY;
  const [upper, lower] = aOnTop ? [a, b] : [b, a];
  const mid = (a.centerY + b.centerY) / 2;
  let up = mid - distance / 2;
  let down = mid + distance / 2;

  const minUp = margin + upper.height / 2;
  const maxDown = mapHeight - margin - lower.height / 2;
  if (up < minUp) {
    up = minUp;
    down = up + distance;
  } else if (down > maxDown) {
    down = maxDown;
    up = down - distance;
  }
  return aOnTop ? [up, down] : [down, up];
}

function thin(points: LatLng[], every: number): LatLng[] {
  const kept = points.filter((_, i) => i % every === 0);
  const last = points.at(-1);
  if (last && kept.at(-1) !== last) kept.push(last);
  return kept;
}

export function buildStaticMapUrl({
  config,
  scheme,
  encodedPolyline,
  viewport,
  size,
  strokeColor,
}: {
  config: MapboxConfig;
  /** 라이트/다크 모드. 다크면 어두운 지도 스타일을 쓴다 */
  scheme: ColorSchemeName;
  encodedPolyline: string;
  viewport: MapViewport;
  size: MapSize;
  strokeColor: string;
}): string {
  const color = strokeColor.replace('#', '');
  const position = `${viewport.center.lng},${viewport.center.lat},${viewport.zoom}`;
  const build = (polyline: string) =>
    `https://api.mapbox.com/styles/v1/${mapStyleFor(config, scheme)}/static/` +
    `path-${STROKE_WIDTH}+${color}-${STROKE_OPACITY}(${encodeURIComponent(polyline)})` +
    `/${position}/${Math.round(size.width)}x${Math.round(size.height)}@2x` +
    `?access_token=${config.token}`;

  let url = build(encodedPolyline);
  if (url.length <= MAX_URL_LENGTH) return url;

  const points = decodePolyline(encodedPolyline);
  for (let every = 2; every < points.length; every++) {
    url = build(encodePolyline(thin(points, every)));
    if (url.length <= MAX_URL_LENGTH) return url;
  }
  return build(encodePolyline([points[0], points.at(-1)!]));
}
