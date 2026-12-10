import type { TextStyle } from 'react-native';

import { fontFamily } from './fonts';

/**
 * 디자인 토큰: 색, 간격, 모서리, 글자 스타일을 한 곳에 모은다.
 * 지금 값은 임시값이다. Figma 디자인을 받으면 이 파일의 값만 바꾸면 앱 전체에 반영된다.
 */

/** Figma 시안에서 확정된 브랜드 색. 라이트/다크 모드와 상관없이 같은 값을 쓴다. */
export const brandColors = {
  /** 스플래시, 로그인 화면 배경 */
  background: '#FFF8F4',
} as const;

export const colors = {
  light: {
    text: '#111318',
    textSecondary: '#60646C',
    background: '#FFFFFF',
    surface: '#F2F3F5',
    border: '#E0E1E6',
    primary: '#208AEF',
    onPrimary: '#FFFFFF',
    danger: '#E5484D',
  },
  dark: {
    text: '#F5F6F8',
    textSecondary: '#B0B4BA',
    background: '#0B0B0C',
    surface: '#1C1D20',
    border: '#2E3135',
    primary: '#3B9BF5',
    onPrimary: '#FFFFFF',
    danger: '#F2555A',
  },
} as const;

export type ColorSchemeName = keyof typeof colors;
export type ThemeColors = { [K in keyof (typeof colors)['light']]: string };

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  full: 999,
} as const;

/**
 * 글자 스타일. 폰트는 Pretendard로 확정이고, 크기와 줄 높이는 아직 임시값이다.
 * Pretendard는 굵기마다 파일이 따로라서 fontWeight 대신 굵기별 fontFamily를 쓴다.
 * (fontWeight를 함께 주면 iOS와 Android가 굵기를 다르게 고를 수 있다.)
 */
export const typography = {
  title: { fontFamily: fontFamily.bold, fontSize: 28, lineHeight: 34 },
  heading: { fontFamily: fontFamily.semiBold, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 22 },
  caption: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
