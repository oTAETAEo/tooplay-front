import { getMapboxConfig } from './mapbox';

describe('getMapboxConfig', () => {
  test('토큰이 없으면 null이다', () => {
    expect(getMapboxConfig({})).toBeNull();
    expect(getMapboxConfig({ EXPO_PUBLIC_MAPBOX_TOKEN: '' })).toBeNull();
  });

  test('스타일이 없으면 기본 스타일을 쓴다', () => {
    expect(getMapboxConfig({ EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.x' })).toEqual({
      token: 'pk.x',
      style: 'mapbox/streets-v12',
    });
  });

  test('mapbox:// 스타일 주소는 사용자/스타일 모양으로 바꾼다', () => {
    expect(
      getMapboxConfig({
        EXPO_PUBLIC_MAPBOX_TOKEN: 'pk.x',
        EXPO_PUBLIC_MAPBOX_STYLE: 'mapbox://styles/user/abc',
      }),
    ).toEqual({ token: 'pk.x', style: 'user/abc' });
  });
});
