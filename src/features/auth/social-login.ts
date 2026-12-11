import { socialLogin } from './api';
import { getAppleIdentityToken, getGoogleAccessToken } from './social-sign-in';
import { applyLoginResponse } from './token-store';
import type { SocialProvider } from './types';

/** signup: 신규 회원(약관 화면으로), signedIn: 로그인 완료(홈으로), cancelled: 사용자가 창을 닫음 */
export type SocialLoginResult = 'signup' | 'signedIn' | 'cancelled';

const getProviderToken: Record<SocialProvider, () => Promise<string | null>> = {
  GOOGLE: getGoogleAccessToken,
  APPLE: getAppleIdentityToken,
};

/** 기기 로그인 창 → 백엔드 소셜 로그인 → 응답 반영(신규 회원이면 가입 정보, 기존 회원이면 토큰 저장) */
export async function signInWithProvider(provider: SocialProvider): Promise<SocialLoginResult> {
  const accessToken = await getProviderToken[provider]();
  if (!accessToken) return 'cancelled';
  const response = await socialLogin({ provider, accessToken });
  return applyLoginResponse(response);
}
