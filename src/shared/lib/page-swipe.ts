/*
 * 옆으로 밀어 넘기는 장(아래 탭, 프로필의 전체 | 쇽 격자)이 함께 쓰는 계산.
 * 장은 왼쪽부터 0, 1, 2… 이고, 왼쪽으로 밀면 다음 장, 오른쪽으로 밀면 앞 장으로 간다.
 */

/** 화면 폭의 이만큼 넘게 밀고 놓으면 옆 장으로 넘긴다(인스타그램처럼 반보다 적게 밀어도 넘어간다) */
const SWIPE_DISTANCE_RATIO = 0.25;
/** 이보다 빠르게(pt/초) 튕기면 조금만 밀어도 넘긴다 */
const SWIPE_VELOCITY = 500;
/** 옆으로 이만큼(pt) 끌어야 넘기기를 시작한다 */
const SWIPE_START = 15;
/** 이보다 위아래로(pt) 먼저 움직이면 옆 밀기가 아니라 세로 스크롤이다 */
export const SWIPE_FAIL_Y = 12;

/** 밀고 놓았을 때 갈 장. 덜 밀었거나, 반대로 튕기며 놓았거나, 그쪽에 장이 없으면 지금 장 */
export function pageSwipeTarget(
  index: number,
  count: number,
  translationX: number,
  velocityX: number,
  width: number,
): number {
  if (translationX === 0) return index;
  const target = index + (translationX < 0 ? 1 : -1);
  if (target < 0 || target >= count) return index;
  const flung = Math.abs(velocityX) > SWIPE_VELOCITY;
  if (flung && Math.sign(velocityX) !== Math.sign(translationX)) return index;
  const farEnough = Math.abs(translationX) > width * SWIPE_DISTANCE_RATIO;
  return farEnough || flung ? target : index;
}

/** 끄는 동안 장이 손가락을 따라갈 거리. 옆 장이 있는 쪽으로 화면 폭까지만, 없는 쪽으로는 움직이지 않는다 */
export function clampPageDrag(
  index: number,
  count: number,
  translationX: number,
  width: number,
): number {
  const min = index < count - 1 ? -width : 0;
  const max = index > 0 ? width : 0;
  return Math.max(min, Math.min(max, translationX));
}

/**
 * 넘기기를 시작하는 가로 거리(gesture-handler activeOffsetX). 옆 장이 있는 쪽으로만 시작해, 반대쪽 끌기는
 * 다른 제스처(쌓인 화면의 밀어서 뒤로 가기 등)에 남긴다. 한 숫자는 음수면 왼쪽으로, 양수면 오른쪽으로
 * 그만큼 끌 때 시작한다는 뜻이다. 양쪽 다 장이 없으면 시작하지 않을 만큼 큰 값을 준다.
 */
export function pageSwipeActiveOffsetX(index: number, count: number): number | [number, number] {
  const hasNext = index < count - 1;
  const hasPrevious = index > 0;
  if (hasNext && hasPrevious) return [-SWIPE_START, SWIPE_START];
  if (hasNext) return -SWIPE_START;
  if (hasPrevious) return SWIPE_START;
  return Number.MAX_SAFE_INTEGER;
}
