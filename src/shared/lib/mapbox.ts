import type { ColorSchemeName } from '@/shared/theme';

export type MapboxConfig = { token: string; style: string; darkStyle: string };

const DEFAULT_STYLE = 'mapbox/streets-v12';
/** 다크 모드 지도. 밝은 지도는 다크 화면에서 눈부시고, 그 위의 흰 상태 표시줄 글자가 보이지 않는다 */
const DEFAULT_DARK_STYLE = 'mapbox/dark-v11';

const toStyleId = (style: string) => style.replace('mapbox://styles/', '');

/** 앱 설정(.env)의 Mapbox 공개 토큰과 스타일(라이트, 다크). 토큰이 없으면 지도를 그리지 않는다. */
export function getMapboxConfig(
  env: Record<string, string | undefined> = {
    EXPO_PUBLIC_MAPBOX_TOKEN: process.env.EXPO_PUBLIC_MAPBOX_TOKEN,
    EXPO_PUBLIC_MAPBOX_STYLE: process.env.EXPO_PUBLIC_MAPBOX_STYLE,
    EXPO_PUBLIC_MAPBOX_STYLE_DARK: process.env.EXPO_PUBLIC_MAPBOX_STYLE_DARK,
  },
): MapboxConfig | null {
  const token = env.EXPO_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;
  return {
    token,
    style: toStyleId(env.EXPO_PUBLIC_MAPBOX_STYLE || DEFAULT_STYLE),
    darkStyle: toStyleId(env.EXPO_PUBLIC_MAPBOX_STYLE_DARK || DEFAULT_DARK_STYLE),
  };
}

/** 지금 라이트/다크 모드에 맞는 지도 스타일(사용자/스타일 모양) */
export function mapStyleFor(config: MapboxConfig, scheme: ColorSchemeName): string {
  return scheme === 'dark' ? config.darkStyle : config.style;
}
