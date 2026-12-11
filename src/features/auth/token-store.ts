/**
 * 토큰 저장, 재발급, 삭제를 하는 유일한 곳(ADR-0002).
 * - 리프레시 토큰: 키체인(expo-secure-store). 액세스 토큰: 메모리(session-store).
 * - 서버가 거절(4xx)하면 세션을 지우고, 네트워크 오류면 토큰을 남겨 다음에 다시 시도한다.
 */
import * as SecureStore from 'expo-secure-store';

import { ApiError, configureApiClient } from '@/shared/api/client';
import { queryClient } from '@/shared/api/query-client';

import { logout, reissueTokens } from './api';
import { useSessionStore } from './session-store';
import type { AuthLoginResponse, AuthTokens } from './types';

export const REFRESH_TOKEN_KEY = 'tooplay.refreshToken';
/** 로그인한 회원 id. 토큰이 아니지만 세션과 함께 남기고 함께 지운다 */
export const USER_ID_KEY = 'tooplay.userId';

/** 잠금 해제 한 번 뒤부터 읽을 수 있게 한다. 푸시 처리처럼 화면이 잠긴 상태의 재발급을 위해서다. */
const KEYCHAIN_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

/** 서버가 토큰을 거절했는지(다시 시도해도 소용없는지) */
function isRejectedByServer(error: unknown) {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

/** 저장된 회원 id. 없거나 숫자가 아니면 null */
async function readUserId() {
  const stored = await SecureStore.getItemAsync(USER_ID_KEY, KEYCHAIN_OPTIONS);
  const userId = stored === null ? NaN : Number(stored);
  return Number.isInteger(userId) ? userId : null;
}

/**
 * 로그인, 회원가입 완료, 재발급 응답을 저장하고 로그인 상태로 만든다.
 * 로그인과 가입 완료는 회원 id를 함께 넘긴다. 재발급은 넘기지 않으므로 저장해 둔 값을 읽는다.
 */
export async function saveSession({
  accessToken,
  refreshToken,
  userId,
}: AuthTokens & { userId?: number }) {
  if (refreshToken) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, KEYCHAIN_OPTIONS);
  }
  if (userId !== undefined) {
    await SecureStore.setItemAsync(USER_ID_KEY, String(userId), KEYCHAIN_OPTIONS);
  }
  useSessionStore.setState({
    status: 'signedIn',
    accessToken,
    signup: null,
    userId: userId ?? (await readUserId()),
  });
}

/**
 * 소셜 로그인 응답을 반영한다.
 * - 신규 회원: 가입 정보(userId, signupTempToken, email)를 메모리에 두고 'signup'을 돌려준다. 약관, 프로필 등록으로 간다
 * - 기존 회원: 토큰을 저장하고 로그인 상태가 된다('signedIn')
 */
export async function applyLoginResponse(response: AuthLoginResponse) {
  if (response.isNewUser || !response.accessToken) {
    if (!response.signupTempToken) throw new Error('signupTempToken missing for new member');
    useSessionStore.setState({
      signup: {
        userId: response.userId,
        signupTempToken: response.signupTempToken,
        email: response.email,
      },
    });
    return 'signup' as const;
  }
  await saveSession({
    accessToken: response.accessToken,
    refreshToken: response.refreshToken,
    userId: response.userId,
  });
  return 'signedIn' as const;
}

/** 기기의 세션을 모두 지운다: 키체인, 메모리 토큰, 서버 데이터 캐시 */
export async function clearSession() {
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, KEYCHAIN_OPTIONS);
  await SecureStore.deleteItemAsync(USER_ID_KEY, KEYCHAIN_OPTIONS);
  useSessionStore.setState({ status: 'signedOut', accessToken: null, signup: null, userId: null });
  queryClient.clear();
}

type RefreshResult = { accessToken: string } | { rejected: boolean };

/** 서버는 재발급 때 리프레시 토큰을 바꾼다. 같은 토큰으로 두 번 보내면 두 번째가 거절되므로 한 번만 보낸다. */
let inFlight: Promise<RefreshResult> | null = null;

async function reissue(): Promise<RefreshResult> {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, KEYCHAIN_OPTIONS);
  if (!refreshToken) return { rejected: true };
  try {
    const tokens = await reissueTokens(refreshToken);
    await saveSession(tokens);
    return { accessToken: tokens.accessToken };
  } catch (error) {
    if (isRejectedByServer(error)) {
      await clearSession();
      return { rejected: true };
    }
    return { rejected: false };
  }
}

function reissueOnce() {
  inFlight ??= reissue().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/** API 클라이언트가 A004를 받았을 때 부른다. 새 액세스 토큰, 실패하면 null */
export async function refreshAccessToken() {
  const result = await reissueOnce();
  return 'accessToken' in result ? result.accessToken : null;
}

/** 앱 시작 때 스플래시 동안 부른다. 끝나면 status가 signedIn 또는 signedOut이다. */
export async function restoreSession() {
  const result = await reissueOnce();
  if (!('accessToken' in result)) {
    useSessionStore.setState({ status: 'signedOut', accessToken: null });
  }
}

/** 로그아웃. 서버 호출이 실패해도 기기의 세션은 지운다. */
export async function signOut() {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, KEYCHAIN_OPTIONS);
  if (refreshToken) {
    await logout(refreshToken).catch(() => undefined);
  }
  await clearSession();
}

/** 앱 시작 때 한 번 불러 API 클라이언트가 이 파일의 토큰을 쓰게 한다. */
export function connectAuthToApiClient() {
  configureApiClient({
    getAccessToken: () => useSessionStore.getState().accessToken,
    refreshAccessToken,
  });
}
