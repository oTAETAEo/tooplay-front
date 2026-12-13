/** 지원 언어(ADR-0005). 추가하면 locales/<언어>/ 폴더와 resources.ts도 함께 늘린다. */
export const SUPPORTED_LANGUAGES = ['ko', 'ja'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'ko';

function isSupported(code: string | null): code is Language {
  return SUPPORTED_LANGUAGES.includes(code as Language);
}

/** i18next의 지금 언어(i18n.language)를 지원 언어로. 모르는 값이면 한국어 */
export function toLanguage(code: string | null | undefined): Language {
  return code != null && isSupported(code) ? code : DEFAULT_LANGUAGE;
}

/**
 * 기기의 선호 언어 목록(설정 순서)에서 지원하는 첫 언어를 고른다. 없으면 한국어.
 * 예: [영어, 일본어] → 일본어
 */
export function resolveLanguage(locales: readonly { languageCode: string | null }[]): Language {
  return locales.map((locale) => locale.languageCode).find(isSupported) ?? DEFAULT_LANGUAGE;
}
