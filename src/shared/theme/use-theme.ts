import { useContext } from 'react';
import { useColorScheme } from 'react-native';

import { ColorSchemeOverrideContext } from './color-scheme-override';
import { colors, layout, radius, spacing, typography, type ColorSchemeName } from './tokens';

/** 현재 라이트/다크 모드에 맞는 토큰을 돌려준다. `ColorSchemeOverride` 안이면 그 모드를 쓴다. */
export function useTheme() {
  const override = useContext(ColorSchemeOverrideContext);
  const system: ColorSchemeName = useColorScheme() === 'dark' ? 'dark' : 'light';
  const scheme = override ?? system;

  return {
    scheme,
    colors: colors[scheme],
    spacing,
    layout,
    radius,
    typography,
  };
}
