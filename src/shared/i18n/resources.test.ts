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

/** { 'auth.loginWithGoogle': '...' } 같은 키와 문구 */
function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[`${prefix}${key}`, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );
}

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힣]/;
const KANA = /[぀-ヿ]/;

describe('문구 파일', () => {
  test('한국어와 일본어의 키가 똑같다(빠진 번역이 없다)', () => {
    const ko = keysOf(resources.ko.translation as Tree).sort();
    const ja = keysOf(resources.ja.translation as Tree).sort();

    expect(ja).toEqual(ko);
  });

  test('일본어 문구에 한글이 없다(한국어를 붙여 넣고 번역을 빠뜨리지 않았다)', () => {
    const entries = Object.entries(flatten(resources.ja.translation as Tree));
    expect(entries.filter(([, value]) => HANGUL.test(value))).toEqual([]);
  });

  test('한국어 문구에 가나가 없다', () => {
    const entries = Object.entries(flatten(resources.ko.translation as Tree));
    expect(entries.filter(([, value]) => KANA.test(value))).toEqual([]);
  });

  test('빈 문구가 없다', () => {
    for (const language of ['ko', 'ja'] as const) {
      const empty = valuesOf(resources[language].translation as Tree).filter((v) => !v.trim());
      expect(empty).toEqual([]);
    }
  });
});
