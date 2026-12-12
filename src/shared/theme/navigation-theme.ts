import { DarkTheme, DefaultTheme, type Theme } from 'expo-router';

import { colors, type ColorSchemeName } from './tokens';

/**
 * 내비게이션(스택, 탭)이 화면 뒤에 칠하는 바탕색을 앱 색 토큰으로 맞춘 테마.
 * 넘기지 않으면 기본 라이트 테마(#F2F2F2)가 쓰여, 다크 모드에서 화면을 밀어 닫을 때
 * iOS 26이 화면을 둥글게 줄이고 튕기는 사이로 밝은 바탕이 보인다.
 */
export function navigationTheme(scheme: ColorSchemeName): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const themeColors = colors[scheme];
  return {
    ...base,
    colors: {
      primary: themeColors.primary,
      background: themeColors.background,
      card: themeColors.surface,
      text: themeColors.text,
      border: themeColors.border,
      notification: themeColors.danger,
    },
  };
}
