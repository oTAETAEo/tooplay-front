import { resolveLanguage, toLanguage } from './languages';

const locales = (...codes: (string | null)[]) => codes.map((languageCode) => ({ languageCode }));

describe('resolveLanguage (기기 언어 → 앱 언어)', () => {
  test('기기 언어가 일본어면 ja', () => {
    expect(resolveLanguage(locales('ja'))).toBe('ja');
  });

  test('기기 언어가 한국어면 ko', () => {
    expect(resolveLanguage(locales('ko'))).toBe('ko');
  });

  test('지원하지 않는 언어뿐이면 ko', () => {
    expect(resolveLanguage(locales('en', 'fr'))).toBe('ko');
    expect(resolveLanguage(locales(null))).toBe('ko');
    expect(resolveLanguage([])).toBe('ko');
  });

  test('선호 언어 목록에서 지원하는 첫 언어를 고른다(영어 다음 일본어면 ja)', () => {
    expect(resolveLanguage(locales('en', 'ja', 'ko'))).toBe('ja');
  });
});

test('toLanguage: 지원 언어는 그대로, 모르는 값은 한국어', () => {
  expect(toLanguage('ja')).toBe('ja');
  expect(toLanguage('ko')).toBe('ko');
  expect(toLanguage('en')).toBe('ko');
  expect(toLanguage(undefined)).toBe('ko');
});
