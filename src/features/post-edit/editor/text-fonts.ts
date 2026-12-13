import { Platform } from 'react-native';

import { fontFamily } from '@/shared/theme';

import type { TextFont } from './edit-state';

/** 사진 위 글자(Skia)가 Pretendard를 찾는 이름. useEditorFonts가 이 이름으로 굵기별 파일을 등록한다 */
export const PRETENDARD = 'Pretendard JP';

export type TextFontSpec = {
  /** Skia 문단 글꼴 목록. 앞 글꼴에 없는 글자(한글, 가나)는 Pretendard로 그린다 */
  families: string[];
  weight: number;
  /** 입력창(React Native) 글꼴. 굵기는 fontWeight 대신 굵기별 이름으로 정한다 */
  native: string;
};

type Os = 'ios' | 'android';

/** 이 기기. 캔버스 문단과 입력창이 같은 글꼴을 고르게 함께 쓴다 */
export const DEVICE_OS: Os = Platform.OS === 'android' ? 'android' : 'ios';

/**
 * 글꼴은 따로 넣지 않고 기기 글꼴을 쓴다. iOS는 기본으로 깔린 글꼴, Android는 fonts.xml의 별칭이다.
 * 기본·라이트는 앱 글꼴(Pretendard JP)이다.
 */
const SYSTEM: Record<
  Exclude<TextFont, 'classic' | 'light'>,
  Record<Os, { family: string; weight: number; native: string }>
> = {
  modern: {
    ios: { family: 'Avenir Next Condensed', weight: 800, native: 'AvenirNextCondensed-Heavy' },
    android: { family: 'sans-serif-condensed', weight: 400, native: 'sans-serif-condensed' },
  },
  serif: {
    ios: { family: 'Georgia', weight: 400, native: 'Georgia' },
    android: { family: 'serif', weight: 400, native: 'serif' },
  },
  signature: {
    ios: { family: 'Snell Roundhand', weight: 400, native: 'SnellRoundhand' },
    android: { family: 'cursive', weight: 400, native: 'cursive' },
  },
  typewriter: {
    ios: { family: 'American Typewriter', weight: 400, native: 'AmericanTypewriter' },
    android: { family: 'monospace', weight: 400, native: 'monospace' },
  },
  poster: {
    ios: { family: 'Futura', weight: 700, native: 'Futura-Bold' },
    android: { family: 'sans-serif-black', weight: 400, native: 'sans-serif-black' },
  },
  marker: {
    ios: { family: 'Marker Felt', weight: 700, native: 'MarkerFelt-Wide' },
    android: { family: 'casual', weight: 400, native: 'casual' },
  },
};

export function textFontSpec(font: TextFont, os: Os): TextFontSpec {
  if (font === 'classic') return { families: [PRETENDARD], weight: 700, native: fontFamily.bold };
  if (font === 'light') {
    return { families: [PRETENDARD], weight: 400, native: fontFamily.regular };
  }
  const system = SYSTEM[font][os];
  return { families: [system.family, PRETENDARD], weight: system.weight, native: system.native };
}
