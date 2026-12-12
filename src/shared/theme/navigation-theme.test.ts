import { DarkTheme, DefaultTheme } from 'expo-router';

import { navigationTheme } from './navigation-theme';
import { colors } from './tokens';

describe('navigationTheme', () => {
  test('다크면 화면 뒤 바탕(스택, 탭)을 앱의 다크 배경색으로 칠한다', () => {
    const theme = navigationTheme('dark');

    expect(theme.dark).toBe(true);
    expect(theme.colors.background).toBe(colors.dark.background);
    expect(theme.colors.card).toBe(colors.dark.surface);
    expect(theme.colors.text).toBe(colors.dark.text);
    expect(theme.colors.border).toBe(colors.dark.border);
    expect(theme.fonts).toBe(DarkTheme.fonts);
  });

  test('라이트면 앱의 라이트 배경색을 쓴다', () => {
    const theme = navigationTheme('light');

    expect(theme.dark).toBe(false);
    expect(theme.colors.background).toBe(colors.light.background);
    expect(theme.fonts).toBe(DefaultTheme.fonts);
  });
});
