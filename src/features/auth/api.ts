import { api } from '@/shared/api/client';

import type { AuthLoginResponse, ReissueResponse, SocialLoginRequest } from './types';

/** 리프레시 토큰으로 새 토큰을 받는다. 서버는 리프레시 토큰도 새로 바꿔 준다(rotation). */
export function reissueTokens(refreshToken: string) {
  return api.post<ReissueResponse>('/api/v1/auth/reissue', { refreshToken }, { skipAuth: true });
}

/** 서버에서 리프레시 토큰을 무효로 만든다. */
export function logout(refreshToken: string) {
  return api.post<null>('/api/v1/auth/logout', { refreshToken }, { skipAuth: true });
}

/** 소셜 로그인. 기존 회원이면 토큰을, 신규 회원이면 가입 토큰(signupTempToken)을 준다. */
export function socialLogin(request: SocialLoginRequest) {
  return api.post<AuthLoginResponse>('/api/v1/auth/social/login', request, { skipAuth: true });
}
