/**
 * 기기의 Google, Apple 로그인 창을 열어 백엔드에 보낼 토큰을 받는다.
 * 둘 다 네이티브 모듈이라 Expo Go에서는 동작하지 않는다. 개발 빌드(npx expo run:ios)에서 쓴다(ADR-0006).
 */
import { GoogleSignin, isCancelledResponse } from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';

/**
 * Google Cloud 프로젝트 TOOPLAY(too-play-b5b03)의 iOS OAuth 클라이언트.
 * 백엔드는 토큰의 aud가 허용 목록(application.yaml google.allowed-client-ids)에 있어야 받는다.
 * 비밀 값이 아니다(앱에 그대로 들어가는 공개 식별자). app.json의 iosUrlScheme은 이 값을 뒤집은 것이다.
 */
const GOOGLE_IOS_CLIENT_ID =
  '670175915904-ntut3cn77r1pt884ldd7immau86dur6i.apps.googleusercontent.com';

let googleConfigured = false;

function configureGoogle() {
  if (googleConfigured) return;
  // Android는 패키지 이름과 서명 키(SHA-1)로 등록된 Android 클라이언트를 자동으로 쓴다
  GoogleSignin.configure({ iosClientId: GOOGLE_IOS_CLIENT_ID });
  googleConfigured = true;
}

/** Google 로그인 후 액세스 토큰. 사용자가 창을 닫으면 null */
export async function getGoogleAccessToken(): Promise<string | null> {
  configureGoogle();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (isCancelledResponse(response)) return null;
  const { accessToken } = await GoogleSignin.getTokens();
  return accessToken;
}

/** Apple 로그인 후 identity token(JWT). 사용자가 취소하면 null. iOS에서만 쓸 수 있다 */
export async function getAppleIdentityToken(): Promise<string | null> {
  try {
    // 서버는 identity token의 email 클레임으로 이메일을 받는다. 이름은 쓰지 않아 요청하지 않는다
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) throw new Error('Apple identity token missing');
    return credential.identityToken;
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw error;
  }
}

/**
 * 기기에 남은 소셜 로그인을 끊는다. 앱에서 로그아웃할 때 부른다.
 * Google은 기기에 로그인이 남아 다음 로그인 때 같은 계정이 이어지므로 끊는다. Apple은 앱이 끊는 API가 없다.
 */
export async function signOutFromSocialProviders(): Promise<void> {
  configureGoogle();
  await GoogleSignin.signOut();
}
