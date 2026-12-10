import { t } from 'i18next';

import { ApiError, type FieldError } from '@/shared/api/client';

import { resources } from './resources';

type ErrorCode = keyof (typeof resources)['ko']['translation']['errors'];

function isKnownCode(code: string): code is ErrorCode {
  return code in resources.ko.translation.errors;
}

/**
 * 에러를 화면 문구로 바꾼다(ADR-0005). 서버 message는 한국어뿐이라 code로 문구 파일에서 찾는다.
 * 문구 파일에 없는 코드일 때만 서버 message를 쓴다. 새 에러 코드를 화면에서 다룰 때 errors.json에 추가한다.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (isKnownCode(error.code)) return t(`errors.${error.code}`);
    if (error.message) return error.message;
  }
  return t('errors.UNKNOWN');
}

/** 입력값 검증 실패(G002)의 필드별 에러 문구 */
export function getFieldErrorMessage(fieldError: FieldError): string {
  if (isKnownCode(fieldError.code)) return t(`errors.${fieldError.code}`);
  return fieldError.message || t('errors.UNKNOWN');
}
