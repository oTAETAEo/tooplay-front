/** 로그인, 재발급 응답에서 앱이 보관하는 토큰. refreshToken은 백엔드 A안 반영 전에는 오지 않는다(ADR-0002). */
export type AuthTokens = {
  accessToken: string;
  refreshToken?: string | null;
};

/** POST /api/v1/auth/reissue 응답 */
export type ReissueResponse = AuthTokens;

export type SessionStatus = 'restoring' | 'signedIn' | 'signedOut';
