import type { AspectRatio, EditCrop, EditState } from './edit-state';

export type Size = { width: number; height: number };

/** 결과 사진 긴 변 최대값(설계 문서). */
export const MAX_OUTPUT_EDGE = 2160;

const RATIO_VALUES: Record<Exclude<AspectRatio, 'original'>, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '16:9': 16 / 9,
};

function rotated(image: Size, rotate90: number): Size {
  return rotate90 % 2 === 1 ? { width: image.height, height: image.width } : image;
}

/** box 안에 들어가는 가장 큰 비율 틀. */
export function frameSize(ratio: AspectRatio, image: Size, box: Size, rotate90 = 0): Size {
  const turned = rotated(image, rotate90);
  const r = ratio === 'original' ? turned.width / turned.height : RATIO_VALUES[ratio];
  if (box.width / box.height > r) return { width: box.height * r, height: box.height };
  return { width: box.width, height: box.width / r };
}

/** 기울인 틀을 사진 축으로 본 반폭·반높이. 사진이 이 상자를 덮으면 틀이 비지 않는다. */
function frameExtent(frame: Size, straighten: number): { ex: number; ey: number } {
  const t = (straighten * Math.PI) / 180;
  const c = Math.abs(Math.cos(t));
  const s = Math.abs(Math.sin(t));
  return {
    ex: (frame.width * c + frame.height * s) / 2,
    ey: (frame.width * s + frame.height * c) / 2,
  };
}

/** 사진(원본 픽셀)을 틀(화면 픽셀)에 그릴 때 틀을 비우지 않는 가장 작은 배율. */
export function minCoverScale(
  image: Size,
  frame: Size,
  rotate90: number,
  straighten: number,
): number {
  const turned = rotated(image, rotate90);
  const { ex, ey } = frameExtent(frame, straighten);
  return Math.max((2 * ex) / turned.width, (2 * ey) / turned.height);
}

/** 확대는 1 이상, 이동은 틀이 비지 않는 범위로 자른다. */
export function clampCrop(
  crop: EditCrop,
  image: Size,
  frame: Size,
  rotate90: number,
  straighten: number,
): EditCrop {
  const scale = Math.max(1, crop.scale);
  const turned = rotated(image, rotate90);
  const s = minCoverScale(image, frame, rotate90, straighten) * scale;
  const { ex, ey } = frameExtent(frame, straighten);
  const t = (straighten * Math.PI) / 180;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  // 화면 이동을 사진 축으로 돌려 자르고 다시 돌린다.
  const dx = crop.x * frame.width;
  const dy = crop.y * frame.height;
  const maxU = snap((turned.width * s) / 2 - ex);
  const maxV = snap((turned.height * s) / 2 - ey);
  const u = clamp(dx * cos + dy * sin, maxU);
  const v = clamp(-dx * sin + dy * cos, maxV);
  return {
    x: (u * cos - v * sin) / frame.width + 0,
    y: (u * sin + v * cos) / frame.height + 0,
    scale,
  };
}

/** 옮길 수 있는 거리(틀 픽셀). 계산 오차로 남는 아주 작은 값(1e-14 등)은 0으로 본다 */
const SNAP_PX = 1e-6;
function snap(max: number): number {
  return max < SNAP_PX ? 0 : max;
}

function clamp(value: number, max: number): number {
  return Math.min(max, Math.max(-max, value));
}

/** 결과 사진 크기: 틀 비율, 긴 변은 원본과 2160 중 작은 것. */
export function outputSize(frame: Size, sourceLongEdge: number): Size {
  const longEdge = Math.min(sourceLongEdge, MAX_OUTPUT_EDGE);
  const k = longEdge / Math.max(frame.width, frame.height);
  return { width: Math.round(frame.width * k), height: Math.round(frame.height * k) };
}

/** 사진을 틀에 그리는 변환: 가운데 위치(틀 픽셀), 회전(라디안), 배율(사진 픽셀 → 틀 픽셀). */
export type PhotoTransform = { centerX: number; centerY: number; rotation: number; scale: number };

/** 화면 캔버스와 결과 파일이 같은 함수로 사진 위치를 정한다(틀 크기만 다르다). */
export function photoTransform(image: Size, state: EditState, frame: Size): PhotoTransform {
  return {
    centerX: frame.width / 2 + state.crop.x * frame.width,
    centerY: frame.height / 2 + state.crop.y * frame.height,
    rotation: ((state.rotate90 * 90 + state.straighten) * Math.PI) / 180,
    scale: minCoverScale(image, frame, state.rotate90, state.straighten) * state.crop.scale,
  };
}
