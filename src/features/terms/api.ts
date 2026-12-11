import { api } from '@/shared/api/client';

import type { AgreeTermsRequest, GetTermsResponse } from './types';

/** 지금 유효한 약관 목록과 본문. 로그인 전(가입 중)에도 부를 수 있다. */
export function getTerms() {
  return api.get<GetTermsResponse>('/api/v1/terms', { skipAuth: true });
}

/** 약관 동의를 저장한다. 가입 완료(signup/complete) 전에 필수 약관이 모두 동의돼 있어야 한다. */
export function agreeTerms(request: AgreeTermsRequest) {
  return api.post<null>('/api/v1/terms/agreements', request, { skipAuth: true });
}
