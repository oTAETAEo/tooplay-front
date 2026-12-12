import { makeMutable, type SharedValue } from 'react-native-reanimated';

/**
 * 쇽처럼 화면을 꽉 채운 미디어 위에 댓글 시트를 띄웠을 때, 미디어를 시트 위 공간에 맞게 줄이기 위한 값.
 * 인스타그램 릴스의 댓글처럼 시트를 끌면 영상이 손가락을 따라 줄었다 커진다.
 *
 * 댓글 시트(features/comments)와 쇽(features/shok)은 서로 다른 화면이고 서로 import할 수 없어서
 * 시트가 getMediaSheetTop()의 값에 윗변 위치를 매 프레임 쓰고, 쇽이 읽는다.
 */

let sheetTop: SharedValue<number> | null = null;

/**
 * 미디어 위에 뜬 시트의 윗변 위치(창 위쪽 끝 기준 y). 시트가 없으면 Infinity.
 * 처음 부를 때 만든다. 파일을 불러올 때 만들면 expo-router 테스트 도구(renderRouter)가 바꿔 넣는
 * Reanimated 목에 makeMutable이 없어 화면 파일을 불러오기만 해도 깨진다
 */
export function getMediaSheetTop() {
  sheetTop ??= makeMutable(Number.POSITIVE_INFINITY);
  return sheetTop;
}

/** 다 줄었을 때 보이는 미디어 모서리 반지름. 인스타그램 릴스 댓글 화면을 보고 맞췄다 */
export const MEDIA_SHEET_RADIUS = 12;
/** 이만큼(15%) 줄어드는 동안 글 위의 버튼과 글자가 사라지고 모서리가 둥글어진다 */
const FADE_SCALE = 0.15;
/** 0으로 나누지 않으려고 둔 가장 작은 배율 */
const MIN_DIVISOR = 0.01;

type MediaShrinkInput = {
  /** getMediaSheetTop()의 값 */
  sheetTop: number;
  /** 상태 표시줄 높이. 줄어든 미디어는 그 아래에 놓인다 */
  topInset: number;
  /** 미디어 한 장의 높이. 미디어 위쪽 끝은 창 위쪽 끝(y = 0)에 있다고 본다 */
  height: number;
};

/**
 * 시트 윗변 위치로 미디어를 얼마나 줄이고 옮길지 계산한다. 가로는 가운데를 기준으로 줄어든다.
 * 미디어는 상태 표시줄 아래와 시트 윗변 사이에 들어간다. 위 여백은 시트가 올라온 만큼 생기다가
 * 상태 표시줄 높이에서 멈춰서, 시트가 막 올라오기 시작할 때 미디어가 갑자기 내려가지 않는다.
 * borderRadius는 줄어들기 전 크기 기준 값이라 화면에서는 MEDIA_SHEET_RADIUS로 보인다.
 */
export function mediaShrink({ sheetTop, topInset, height }: MediaShrinkInput) {
  'worklet';
  const top = Math.min(topInset, Math.max(0, height - sheetTop));
  const scale = Math.min(1, Math.max(0, (sheetTop - top) / height));
  const translateY = top - (height * (1 - scale)) / 2;
  const fade = Math.min(1, (1 - scale) / FADE_SCALE);
  return {
    scale,
    translateY,
    overlayOpacity: 1 - fade,
    borderRadius: (MEDIA_SHEET_RADIUS * fade) / Math.max(scale, MIN_DIVISOR),
  };
}
