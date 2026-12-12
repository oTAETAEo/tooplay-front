/** 로그인, 재발급 응답에서 앱이 보관하는 토큰. refreshToken은 백엔드 A안 반영 전에는 오지 않는다(ADR-0002). */
export type AuthTokens = {
  accessToken: string;
  refreshToken?: string | null;
};

/** POST /api/v1/auth/reissue 응답 */
export type ReissueResponse = AuthTokens;

/** POST /api/v1/users/temp-token 응답(개발 서버 전용). 리프레시 토큰은 없다 */
export type DevTokenResponse = { accessToken: string };

export type SessionStatus = 'restoring' | 'signedIn' | 'signedOut';

/** 백엔드 SocialLogin enum */
export type SocialProvider = 'GOOGLE' | 'APPLE';

/** POST /api/v1/auth/social/login 요청. Google은 액세스 토큰, Apple은 identity token을 보낸다 */
export type SocialLoginRequest = {
  provider: SocialProvider;
  accessToken: string;
};

/**
 * 소셜 로그인, 가입 완료 응답(백엔드 AuthLoginResponse).
 * 신규 회원(isNewUser)이면 accessToken 대신 signupTempToken이 온다. 약관 동의와 가입 완료에 쓴다.
 */
export type AuthLoginResponse = {
  isNewUser: boolean;
  accessToken: string | null;
  refreshToken?: string | null;
  signupTempToken: string | null;
  userId: number;
  email: string | null;
  profileImage: string | null;
};

/** 가입을 마치기 전(약관, 프로필 등록)에 쓰는 정보. 메모리에만 둔다 */
export type SignupSession = {
  userId: number;
  signupTempToken: string;
  /** 소셜 계정의 이메일. 주지 않는 계정도 있다 */
  email: string | null;
};
