import { getLocales } from 'expo-localization';
import i18n, { changeLanguage, use as registerPlugin } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { configureApiClient } from '@/shared/api/client';

import { DEFAULT_LANGUAGE, resolveLanguage, type Language } from './languages';
import { resources } from './resources';

/**
 * 앱 시작 때 한 번 부른다(app/_layout). 기기 언어로 문구 언어를 정하고,
 * API 요청의 Accept-Language도 같은 언어를 쓰게 한다(ADR-0005).
 * iOS는 기기 언어를 바꾸면 앱이 다시 시작되므로 실행 중에 다시 읽지 않는다.
 */
export function setupI18n(language: Language = resolveLanguage(getLocales())) {
  if (i18n.isInitialized) {
    changeLanguage(language);
  } else {
    registerPlugin(initReactI18next).init({
      resources,
      lng: language,
      fallbackLng: DEFAULT_LANGUAGE,
      // React가 이미 이스케이프하므로 끈다.
      interpolation: { escapeValue: false },
      // 문구가 코드에 들어 있으니 첫 화면부터 바로 쓸 수 있게 동기로 초기화한다.
      initAsync: false,
    });
  }
  configureApiClient({ getLanguage: () => i18n.language });
}

export { i18n };
export { SUPPORTED_LANGUAGES, toLanguage, type Language } from './languages';
export { getErrorMessage, getFieldErrorMessage } from './error-message';
