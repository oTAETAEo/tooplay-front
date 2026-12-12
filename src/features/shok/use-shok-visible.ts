import { useIsFocused, useNavigation, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';

import { useAppActive } from '@/shared/lib/use-app-active';

/** 댓글 시트 경로. 시트는 쇽 위에 반쯤 겹쳐 떠서, 열려 있어도 뒤의 쇽은 보인다 */
const COMMENTS_SHEET_PATH = /^\/post\/[^/]+\/comments$/;

/**
 * 쇽이 사람에게 보이는지. 쇽 탭이 맨 위에 있거나, 쇽 위에 댓글 시트만 반쯤 겹쳐 있을 때 true다.
 * 다른 탭, 글 상세가 덮거나 앱이 백그라운드에 있으면 false
 */
export function useShokVisible() {
  const focused = useIsFocused();
  const pathname = usePathname();
  const appActive = useAppActive();
  const overSheet = COMMENTS_SHEET_PATH.test(pathname);
  // 쇽이 보이던 중에 댓글 시트가 열렸는지. 다른 탭에서 연 시트 뒤에서는 재생하지 않는다.
  const [coveredBySheet, setCoveredBySheet] = useState(false);
  const [wasFocused, setWasFocused] = useState(focused);
  if (wasFocused !== focused) {
    setWasFocused(focused);
    setCoveredBySheet(!focused && overSheet);
  }
  return appActive && (focused || (coveredBySheet && overSheet));
}

/**
 * 어두운 미디어 위라 쇽이 보일 때만 상태 표시줄 글자를 흰색으로 한다.
 * expo-status-bar의 <StatusBar>도 iOS에서 듣지만(2026-12-12 시뮬레이터 확인), 여기서는 react-navigation 화면 옵션 statusBarStyle을 바꾼다.
 * target 'parent'(기본)는 탭들을 담은 루트 Stack 화면((tabs))의 statusBarStyle 옵션을 바꾼다(쇽 탭용).
 * 루트 Stack에 직접 올라간 화면(검색 격자에서 연 뷰어)은 자기 옵션을 바꿔야 하니 'self'를 넘긴다.
 */
export function useLightStatusBar(visible: boolean, target: 'parent' | 'self' = 'parent') {
  const navigation = useNavigation();
  useEffect(() => {
    const screen = target === 'parent' ? navigation.getParent() : navigation;
    screen?.setOptions({ statusBarStyle: visible ? 'light' : 'auto' });
  }, [navigation, target, visible]);
}
