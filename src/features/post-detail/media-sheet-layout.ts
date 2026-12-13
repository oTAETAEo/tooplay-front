/**
 * 글 상세 기록 시트의 높이와, 시트 윗변 위치에 따라 뒤의 사진·버튼을 어디에 둘지 계산한다
 * (docs/superpowers/specs/2026-12-13-post-detail-media-sheet-design.md).
 * 높이는 모두 pt, 위치는 화면 위쪽 끝(y = 0, 상태 표시줄 포함) 기준이다.
 */

/** 시트가 멈추는 세 곳. gorhom 시트의 snapPoints 순서(낮은 것부터)와 같다 */
export const SHEET_INDEX = { peek: 0, mid: 1, full: 2 } as const;
export type SheetIndex = (typeof SHEET_INDEX)[keyof typeof SHEET_INDEX];

/** 손잡이 크기(iOS 시트의 손잡이 36×5)와 위 여백. 댓글 시트의 손잡이와 같다 */
export const GRABBER_WIDTH = 36;
export const GRABBER_HEIGHT = 5;
export const GRABBER_TOP_GAP = 8;
/** 손잡이 아래 여백. 댓글 시트(쇽 위)의 손잡이 아래 여백(spacing.md)과 같다 */
const GRABBER_BOTTOM_GAP = 16;
/** 손잡이 영역 높이(8 + 5 + 16). 아래로 내렸을 때 이만큼만 화면에 걸친다 */
export const SHEET_HANDLE_HEIGHT = GRABBER_TOP_GAP + GRABBER_HEIGHT + GRABBER_BOTTOM_GAP;

/** 지도·사진 바꾸기 버튼(post-hero.tsx)의 한 변과, 시트 윗변에서 띄우는 거리 */
const TOGGLE_SIZE = 40;
const TOGGLE_MARGIN = 12;
/** 시트가 아래 상태에서 이만큼 올라오는 동안 본문이 나타난다. 아래 상태에서는 손잡이만 보이게 한다 */
const BODY_FADE_DISTANCE = 80;
/** 시트가 위 상태에서 이만큼 내려가는 동안 위쪽 띠가 사라진다 */
const STRIP_FADE_DISTANCE = 40;

type SnapInput = {
  /** 시트를 담은 화면 높이 */
  containerHeight: number;
  /** 맨 위 사진 칸 높이(가로 × 1.25). 중간 높이에서 시트 윗변이 여기에 온다 */
  heroHeight: number;
  /** 위로 올려도 남겨 두는 높이(상태 표시줄 + 뒤로 가기 줄). 시트는 그 아래에서 멈춘다 */
  topInset: number;
  /** 홈 표시줄 높이. 아래로 내려도 손잡이가 그 위에 보인다 */
  bottomInset: number;
};

/** 시트 높이(화면 아래에서 잰 값). [아래(손잡이만), 중간(지금 화면), 위(뒤로 가기 줄 아래까지)] */
export function sheetSnapPoints({
  containerHeight,
  heroHeight,
  topInset,
  bottomInset,
}: SnapInput): [number, number, number] {
  return [
    SHEET_HANDLE_HEIGHT + bottomInset,
    containerHeight - heroHeight,
    containerHeight - topInset,
  ];
}

/**
 * 사진 칸을 아래로 옮길 거리. 중간(시트 윗변 = 사진 아래 끝)에서는 0이고,
 * 시트가 내려갈수록 시트 위 공간의 세로 가운데로 간다. 시트가 사진을 덮으며 올라갈 때는 움직이지 않는다
 */
export function photoOffset(sheetTop: number, heroHeight: number): number {
  'worklet';
  return Math.max(0, (sheetTop - heroHeight) / 2);
}

/** 지도·사진 바꾸기 버튼의 위쪽 끝. 시트 윗변 바로 위 오른쪽에 붙어 시트를 따라간다 */
export function toggleTop(sheetTop: number): number {
  'worklet';
  return sheetTop - TOGGLE_SIZE - TOGGLE_MARGIN;
}

/**
 * 지도 경로를 맞출 때 아래에서 비울 높이(시트가 덮는 높이). 위에서는 지도가 시트에 가려 보이지 않으니
 * 중간 값을 그대로 둬서 다시 맞추지 않는다
 */
export function mapBottomInset(index: SheetIndex, snapPoints: [number, number, number]): number {
  return snapPoints[Math.min(index, SHEET_INDEX.mid)];
}

/** 0~1로 자른다 */
function clamp01(value: number): number {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

/** 본문 불투명도. 아래 상태(시트 윗변 = peekTop)에서 0, 그보다 80 올라오면 1이다 */
export function bodyOpacity(sheetTop: number, peekTop: number): number {
  'worklet';
  return clamp01((peekTop - sheetTop) / BODY_FADE_DISTANCE);
}

/**
 * 위쪽 띠(상태 표시줄 + 뒤로 가기 줄을 덮는 바탕색) 불투명도. 위 상태(시트 윗변 = fullTop)에서 1,
 * 그보다 40 내려가면 0이다. 위에서는 본문이 그 밑으로 지나가고, 내려가면 뒤의 지도·사진이 보여야 한다
 */
export function stripOpacity(sheetTop: number, fullTop: number): number {
  'worklet';
  return clamp01(1 - (sheetTop - fullTop) / STRIP_FADE_DISTANCE);
}
