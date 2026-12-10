import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './client';

const MAX_RETRIES = 2;

/** 4xx는 요청 자체가 잘못이라 다시 보내도 같다. 네트워크 오류와 5xx만 재시도한다. */
export function shouldRetry(failureCount: number, error: unknown) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < MAX_RETRIES;
}

/** 앱 전체에서 하나만 쓰는 서버 데이터 캐시. 로그아웃하면 비운다(features/auth/token-store). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry },
    mutations: { retry: false },
  },
});
