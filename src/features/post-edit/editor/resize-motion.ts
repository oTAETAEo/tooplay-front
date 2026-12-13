import { withTiming, type LayoutAnimationsValues } from 'react-native-reanimated';

import { SHEET_EASING, SHEET_ENTER_MS, SHEET_EXIT_MS } from './editor-sheet';

type Rect = Pick<
  LayoutAnimationsValues,
  | 'currentGlobalOriginX'
  | 'currentGlobalOriginY'
  | 'currentWidth'
  | 'currentHeight'
  | 'targetGlobalOriginX'
  | 'targetGlobalOriginY'
  | 'targetWidth'
  | 'targetHeight'
>;

/**
 * 새 자리·크기로 그린 사진이 옛 자리·크기로 보이게 하는 transform(가운데 기준 scale 뒤 이동).
 * 가운데가 그대로면(비율·회전만 바뀌면) 움직이지 않는다(null)
 */
export function resizeStart(values: Rect) {
  'worklet';
  const shiftX =
    values.currentGlobalOriginX +
    values.currentWidth / 2 -
    (values.targetGlobalOriginX + values.targetWidth / 2);
  const shiftY =
    values.currentGlobalOriginY +
    values.currentHeight / 2 -
    (values.targetGlobalOriginY + values.targetHeight / 2);
  if (Math.abs(shiftX) < 0.5 && Math.abs(shiftY) < 0.5) return null;
  return {
    shiftX,
    shiftY,
    scale: values.targetWidth > 0 ? values.currentWidth / values.targetWidth : 1,
    shrinking: values.targetHeight < values.currentHeight,
  };
}

/**
 * 도구 시트가 열리고 닫혀 사진 영역 높이가 바뀌면 사진이 새 크기로 바로 그려진다.
 * 레이아웃 전환은 그 새 크기가 화면에 붙는 그 프레임에 UI 스레드에서 옛 자리·크기의 transform을 걸고
 * 시트와 같은 시간·곡선으로 풀어, 사진이 시트를 따라 부드럽게 줄고 커진다.
 * (JS에서 공유 값을 넣으면 새 크기가 먼저 한 프레임 보여 사진이 위로 튀었다가 내려왔다)
 */
export function resizeLayoutTransition(values: LayoutAnimationsValues) {
  'worklet';
  const start = resizeStart(values);
  if (!start) {
    return {
      initialValues: { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
      animations: {
        transform: [
          { translateX: withTiming(0, { duration: 0 }) },
          { translateY: withTiming(0, { duration: 0 }) },
          { scale: withTiming(1, { duration: 0 }) },
        ],
      },
    };
  }
  const timing = {
    duration: start.shrinking ? SHEET_ENTER_MS : SHEET_EXIT_MS,
    easing: SHEET_EASING,
  };
  return {
    initialValues: {
      transform: [
        { translateX: start.shiftX },
        { translateY: start.shiftY },
        { scale: start.scale },
      ],
    },
    animations: {
      transform: [
        { translateX: withTiming(0, timing) },
        { translateY: withTiming(0, timing) },
        { scale: withTiming(1, timing) },
      ],
    },
  };
}
