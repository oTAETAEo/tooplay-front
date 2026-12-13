import { clampPageDrag, pageSwipeActiveOffsetX, pageSwipeTarget } from '@/shared/lib/page-swipe';

import type { ProfileGridTab } from '../types';

/** 탭 순서(왼쪽부터). 왼쪽으로 밀면 다음 탭, 오른쪽으로 밀면 앞 탭으로 간다 */
export const GRID_TAB_ORDER: readonly ProfileGridTab[] = ['all', 'shok'];

const indexOf = (tab: ProfileGridTab) => GRID_TAB_ORDER.indexOf(tab);

/** 밀어서 넘길 옆 탭. 민 방향에 옆 탭이 없거나 덜 밀었으면 null(그대로 둔다) */
export function swipeTargetTab(
  tab: ProfileGridTab,
  translationX: number,
  velocityX: number,
  width: number,
): ProfileGridTab | null {
  const index = indexOf(tab);
  const target = pageSwipeTarget(index, GRID_TAB_ORDER.length, translationX, velocityX, width);
  return target === index ? null : GRID_TAB_ORDER[target];
}

/**
 * 탭 넘기기를 시작하는 가로 거리. 옆 탭이 있는 쪽으로만 시작한다.
 * 반대쪽 끌기는 남겨 둬야 탭 위에 쌓인 남의 프로필에서 오른쪽으로 밀어 뒤로 가기가 그대로 된다.
 */
export function swipeActiveOffsetX(tab: ProfileGridTab): number | [number, number] {
  return pageSwipeActiveOffsetX(indexOf(tab), GRID_TAB_ORDER.length);
}

/** 끄는 동안 격자가 손가락을 따라갈 거리 */
export function clampSwipe(tab: ProfileGridTab, translationX: number, width: number): number {
  return clampPageDrag(indexOf(tab), GRID_TAB_ORDER.length, translationX, width);
}
