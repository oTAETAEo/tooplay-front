import { api } from '@/shared/api/client';

import type { ReissueResponse } from './types';

/** 리프레시 토큰으로 새 토큰을 받는다. 서버는 리프레시 토큰도 새로 바꿔 준다(rotation). */
export function reissueTokens(refreshToken: string) {
  return api.post<ReissueResponse>('/api/v1/auth/reissue', { refreshToken }, { skipAuth: true });
}

/** 서버에서 리프레시 토큰을 무효로 만든다. */
export function logout(refreshToken: string) {
  return api.post<null>('/api/v1/auth/logout', { refreshToken }, { skipAuth: true });
}
