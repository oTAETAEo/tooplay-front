import { createContext, useContext } from 'react';
import { Gesture } from 'react-native-gesture-handler';

import { SWIPE_FAIL_Y } from '@/shared/lib/page-swipe';

/** 아래 탭 넘기기(PagerTabs)가 화면에 내주는 조작. 화면은 useTabPagerSwipe로 받은 제스처를 붙이기만 한다 */
export type TabPagerControl = {
  /** 넘기기를 시작하는 가로 거리(gesture-handler activeOffsetX). 첫 탭은 왼쪽으로만, 끝 탭은 오른쪽으로만 */
  activeOffsetX: number | [number, number];
  /** 손가락을 댔을 때. 옆 탭을 미리 그려 끌기 시작하자마자 보이게 한다 */
  begin: () => void;
  update: (translationX: number) => void;
  end: (translationX: number, velocityX: number) => void;
};

export const TabPagerContext = createContext<TabPagerControl | null>(null);

/**
 * 아래 탭을 손가락으로 끌어 옆 탭으로 넘기는 제스처(인스타그램처럼, 사용자 요청 2026-12-13, ADR-0015).
 * 탭 화면 안에서만 있고, 탭 위에 쌓은 화면(남의 프로필 등)에서는 null이다. 화면마다 끌 수 있는 곳에만
 * GestureDetector로 붙인다(지금은 내 프로필 머리). 같은 제스처를 두 곳에 붙일 수 없으니 붙이는 곳마다 부른다.
 */
export function useTabPagerSwipe() {
  const pager = useContext(TabPagerContext);
  if (!pager) return null;
  // 끄는 동안은 JS에서 따라가도 transform 하나라 충분하다(runOnJS)
  return Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX(pager.activeOffsetX)
    .failOffsetY([-SWIPE_FAIL_Y, SWIPE_FAIL_Y])
    .onBegin(() => pager.begin())
    .onUpdate((event) => pager.update(event.translationX))
    .onEnd((event) => pager.end(event.translationX, event.velocityX));
}
