import { createContext, useContext, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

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
 * GestureDetector로 붙인다(보통은 TabSwipeArea로 감싼다). 같은 제스처를 두 곳에 붙일 수 없으니 붙이는 곳마다 부른다.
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

type TabSwipeAreaProps = {
  /** false면 끌어도 넘기지 않는다(옆에 겹쳐 둔 장처럼 지금 보이지 않는 곳) */
  enabled?: boolean;
  /** 테스트에서 제스처를 찾는 이름 */
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * 감싼 곳을 옆으로 끌면 아래 탭이 손가락을 따라 옆 탭으로 넘어간다(ADR-0015). 내 프로필 머리, 홈 글의
 * 작성자 줄과 좋아요 줄 아래, 한 장뿐인 사진·지도, 쇽 글의 작성자 줄에 쓴다. 안의 버튼 누르기와 세로 스크롤은 그대로 된다.
 * 탭 위에 쌓은 화면(남의 프로필, 글 상세 등)에서는 넘길 아래 탭이 없어 아무 일도 하지 않는다.
 */
export function TabSwipeArea({ enabled = true, testID, style, children }: TabSwipeAreaProps) {
  const tabSwipe = useTabPagerSwipe();
  const swipe = (tabSwipe ?? Gesture.Pan()).enabled(enabled && tabSwipe != null);
  if (testID) swipe.withTestId(testID);
  return (
    <GestureDetector gesture={swipe}>
      <View style={style}>{children}</View>
    </GestureDetector>
  );
}
