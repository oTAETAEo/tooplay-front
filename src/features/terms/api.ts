import { api } from '@/shared/api/client';

import type { GetTermsResponse } from './types';

/** 지금 유효한 약관 목록과 본문. 로그인 전(가입 중)에도 부를 수 있다. */
export function getTerms() {
  return api.get<GetTermsResponse>('/api/v1/terms', { skipAuth: true });
}
