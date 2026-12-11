import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { agreeTerms, getTerms } from './api';
import type { AgreeTermsRequest, TermType } from './types';

/**
 * 약관 쿼리 키. 언어마다 따로 둔다(Accept-Language).
 * 지금 서버는 한국어 본문만 주지만, 일본어 본문이 생기면 언어를 바꿨을 때 다시 받아야 한다.
 */
export const termsKeys = {
  all: ['terms'] as const,
  list: (language: string) => [...termsKeys.all, 'list', language] as const,
};

/** 약관은 자주 바뀌지 않는다. 앱을 쓰는 동안은 한 번 받은 것을 쓴다. */
const TERMS_STALE_TIME = 30 * 60 * 1000;

/**
 * 약관 하나. 목록 API 하나를 두 약관 화면이 나눠 써서 서버에는 한 번만 묻는다.
 * 서버에 그 종류가 없으면 data가 null이다.
 */
export function useTerm(type: TermType) {
  const { i18n } = useTranslation();

  return useQuery({
    queryKey: termsKeys.list(i18n.language),
    queryFn: getTerms,
    staleTime: TERMS_STALE_TIME,
    select: (data) => data.terms.find((term) => term.type === type) ?? null,
  });
}

/** 약관 동의 저장 */
export function useAgreeTerms() {
  return useMutation({ mutationFn: (request: AgreeTermsRequest) => agreeTerms(request) });
}
