import { useLayoutEffect, useRef } from 'react';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { SHEET_ENTER_MS, SHEET_EXIT_MS } from './editor-sheet';

/**
 * 도구 시트가 열리고 닫히면 캔버스 영역 높이가 한 번에 바뀌어 사진이 튄다.
 * 새 크기로 바로 그리되, 그리기 전에 옛 크기·자리로 보이게 transform을 걸고 시트와 같은 시간에 풀어
 * 사진이 시트를 따라 부드럽게 줄고 커지게 한다(영역 위쪽은 그대로라 가운데가 높이 차의 절반만큼 옮겨진다).
 */
/** frameWidth: 지금 비율 틀의 너비(그릴 준비가 안 됐으면 0) */
export function useResizeMotion(frameWidth: number, boxHeight: number) {
  const shiftY = useSharedValue(0);
  const scale = useSharedValue(1);
  const last = useRef<{ frameWidth: number; boxHeight: number } | null>(null);

  useLayoutEffect(() => {
    if (frameWidth === 0 || boxHeight === 0) return;
    const old = last.current;
    last.current = { frameWidth, boxHeight };
    if (!old || old.boxHeight === boxHeight) return;
    const duration = boxHeight < old.boxHeight ? SHEET_ENTER_MS : SHEET_EXIT_MS;
    shiftY.value = (old.boxHeight - boxHeight) / 2;
    scale.value = old.frameWidth / frameWidth;
    shiftY.value = withTiming(0, { duration });
    scale.value = withTiming(1, { duration });
  }, [frameWidth, boxHeight, shiftY, scale]);

  return useAnimatedStyle(() => ({
    transform: [{ translateY: shiftY.value }, { scale: scale.value }],
  }));
}
