export type MapboxConfig = { token: string; style: string };

const DEFAULT_STYLE = 'mapbox/streets-v12';

/** 앱 설정(.env)의 Mapbox 공개 토큰과 스타일. 토큰이 없으면 지도를 그리지 않는다. */
export function getMapboxConfig(
  env: Record<string, string | undefined> = {
    EXPO_PUBLIC_MAPBOX_TOKEN: process.env.EXPO_PUBLIC_MAPBOX_TOKEN,
    EXPO_PUBLIC_MAPBOX_STYLE: process.env.EXPO_PUBLIC_MAPBOX_STYLE,
  },
): MapboxConfig | null {
  const token = env.EXPO_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;
  const style = (env.EXPO_PUBLIC_MAPBOX_STYLE || DEFAULT_STYLE).replace('mapbox://styles/', '');
  return { token, style };
}
