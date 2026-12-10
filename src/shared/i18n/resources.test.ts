import { resources } from './resources';

type Tree = { [key: string]: string | Tree };

/** 'auth.loginWithGoogle' 같은 키 목록 */
function keysOf(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : keysOf(value, `${prefix}${key}.`),
  );
}

function valuesOf(tree: Tree): string[] {
  return Object.values(tree).flatMap((value) =>
    typeof value === 'string' ? [value] : valuesOf(value),
  );
}

describe('문구 파일', () => {
  test('한국어와 일본어의 키가 똑같다(빠진 번역이 없다)', () => {
    const ko = keysOf(resources.ko.translation as Tree).sort();
    const ja = keysOf(resources.ja.translation as Tree).sort();

    expect(ja).toEqual(ko);
  });

  test('빈 문구가 없다', () => {
    for (const language of ['ko', 'ja'] as const) {
      const empty = valuesOf(resources[language].translation as Tree).filter((v) => !v.trim());
      expect(empty).toEqual([]);
    }
  });
});
