import { useColorScheme } from 'react-native';

import { colors, layout, radius, spacing, typography, type ColorSchemeName } from './tokens';

/** 현재 라이트/다크 모드에 맞는 토큰을 돌려준다. */
export function useTheme() {
  const scheme: ColorSchemeName = useColorScheme() === 'dark' ? 'dark' : 'light';

  return {
    scheme,
    colors: colors[scheme],
    spacing,
    layout,
    radius,
    typography,
  };
}
