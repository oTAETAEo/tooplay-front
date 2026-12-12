import { colors } from './tokens';

describe('colors', () => {
  test('라이트와 다크는 같은 색 이름을 가진다', () => {
    expect(Object.keys(colors.dark).sort()).toEqual(Object.keys(colors.light).sort());
  });

  test('미디어 위 색(media*)은 다크 모드에서도 라이트와 같다', () => {
    const mediaKeys = Object.keys(colors.light).filter((key) => key.startsWith('media'));

    expect(mediaKeys).toContain('mediaText');
    for (const key of mediaKeys) {
      expect(colors.dark[key as keyof typeof colors.dark]).toBe(
        colors.light[key as keyof typeof colors.light],
      );
    }
  });
});
