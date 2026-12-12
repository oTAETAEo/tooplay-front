import i18n, { t } from 'i18next';

import { ApiError, CLIENT_ERROR_CODES, type FieldError } from '@/shared/api/client';

import type { Language } from './languages';
import { resources } from './resources';

type ErrorCode = keyof (typeof resources)['ko']['translation']['errors'];

/** 서버 message가 쓰인 언어. 백엔드에 다국어가 없어 한국어로 고정돼 있다(ADR-0005). */
const SERVER_MESSAGE_LANGUAGE: Language = 'ko';

function isKnownCode(code: string): code is ErrorCode {
  return code in resources.ko.translation.errors;
}

/** 서버 message를 그대로 보여 줘도 되는지. 앱 언어가 서버 문구의 언어와 같을 때만 그렇다. */
function canShowServerMessage(): boolean {
  return i18n.language === SERVER_MESSAGE_LANGUAGE;
}

/** HTTP 상태에 맞는 문구 키(errors.HTTP_404 등). 5xx는 하나로 묶는다. 없으면 null. */
function statusCode(status: number): ErrorCode | null {
  if (status >= 500) return 'HTTP_5XX';
  const key = `HTTP_${status}`;
  return isKnownCode(key) ? key : null;
}

/**
 * 에러를 화면 문구로 바꾼다(ADR-0005). 서버 message는 한국어뿐이라 code로 문구 파일에서 찾는다.
 * 1. 문구 파일에 있는 code면 그 문구
 * 2. 앱 언어가 한국어면 서버 message(상태별 문구보다 구체적이다)
 * 3. HTTP 상태별 문구(errors.HTTP_404 등)
 * 4. 일반 오류 문구
 * 껍데기가 아닌 응답(code가 UNKNOWN)의 message는 개발용이라 쓰지 않고 상태별 문구로 간다.
 * 새 에러 코드를 화면에서 다룰 때 errors.json에 추가한다.
 */
export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return t('errors.UNKNOWN');

  const fromClient = error.code === CLIENT_ERROR_CODES.unknown;
  if (!fromClient && isKnownCode(error.code)) return t(`errors.${error.code}`);
  if (!fromClient && error.message && canShowServerMessage()) return error.message;

  const byStatus = statusCode(error.status);
  return t(`errors.${byStatus ?? 'UNKNOWN'}`);
}

/**
 * 입력값 검증 실패(G002)의 필드별 에러 문구. 문구 파일에 없는 코드면 한국어에서는 서버 message,
 * 그 밖의 언어에서는 입력값 확인 문구(errors.G002)를 쓴다.
 */
export function getFieldErrorMessage(fieldError: FieldError): string {
  if (isKnownCode(fieldError.code)) return t(`errors.${fieldError.code}`);
  if (fieldError.message && canShowServerMessage()) return fieldError.message;
  return t('errors.G002');
}
