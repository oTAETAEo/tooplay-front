import { api } from '@/shared/api/client';

import type {
  AuthLoginResponse,
  DevTokenResponse,
  ReissueResponse,
  SocialLoginRequest,
} from './types';

/** 리프레시 토큰으로 새 토큰을 받는다. 서버는 리프레시 토큰도 새로 바꿔 준다(rotation). */
export function reissueTokens(refreshToken: string) {
  return api.post<ReissueResponse>('/api/v1/auth/reissue', { refreshToken }, { skipAuth: true });
}

/**
 * 서버에서 리프레시 토큰을 무효로 만든다.
 * 백엔드는 로그아웃에 액세스 토큰을 요구하므로 skipAuth를 쓰지 않는다. 만료됐으면 클라이언트가 재발급한 뒤 다시 보낸다.
 */
export function logout(refreshToken: string) {
  return api.post<null>('/api/v1/auth/logout', { refreshToken });
}

/** 소셜 로그인. 기존 회원이면 토큰을, 신규 회원이면 가입 토큰(signupTempToken)을 준다. */
export function socialLogin(request: SocialLoginRequest) {
  return api.post<AuthLoginResponse>('/api/v1/auth/social/login', request, { skipAuth: true });
}

/**
 * 개발 서버 전용 임시 토큰. 소셜 로그인 없이 회원 id로 액세스 토큰(60분)만 받는다. 리프레시 토큰은 주지 않는다.
 * 개발 빌드의 자동 로그인에만 쓴다(dev-user.ts, token-store.ts).
 */
export function issueDevToken(userId: number) {
  return api.post<DevTokenResponse>('/api/v1/users/temp-token', undefined, {
    params: { userId },
    skipAuth: true,
  });
}
