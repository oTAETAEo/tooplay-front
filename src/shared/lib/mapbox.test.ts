import { getMapboxConfig, mapStyleFor } from './mapbox';

describe('getMapboxConfig', () => {
  test('토큰이 없으면 null이다', () => {
    expect(getMapboxConfig({})).toBeNull();
    expect(getMapboxConfig({ EXPO_PUBLIC_MAPBOX_TOKEN: '' })).toBeNull();
  });

  test('스타일이 없으면 기본 스타일을 쓴다', () => {
    expect(getMapboxConfig({ EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.x' })).toEqual({
      token: 'pk.x',
      style: 'mapbox/streets-v12',
      darkStyle: 'mapbox/dark-v11',
    });
  });

  test('mapbox:// 스타일 주소는 사용자/스타일 모양으로 바꾼다', () => {
    expect(
      getMapboxConfig({
        EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.x',
        EXPO_PUBLIC_MAPBOX_STYLE: 'mapbox://styles/user/abc',
        EXPO_PUBLIC_MAPBOX_STYLE_DARK: 'mapbox://styles/user/abc-dark',
      }),
    ).toEqual({ token: 'pk.x', style: 'user/abc', darkStyle: 'user/abc-dark' });
  });
});

describe('mapStyleFor', () => {
  const config = { token: 'pk.x', style: 'mapbox/streets-v12', darkStyle: 'mapbox/dark-v11' };

  test('라이트 모드는 기본 스타일, 다크 모드는 어두운 스타일을 쓴다', () => {
    expect(mapStyleFor(config, 'light')).toBe('mapbox/streets-v12');
    expect(mapStyleFor(config, 'dark')).toBe('mapbox/dark-v11');
  });
});
