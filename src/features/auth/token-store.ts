/**
 * 토큰 저장, 재발급, 삭제를 하는 유일한 곳(ADR-0002).
 * - 리프레시 토큰: 키체인(expo-secure-store). 액세스 토큰: 메모리(session-store).
 * - 서버가 거절(4xx)하면 세션을 지우고, 네트워크 오류면 토큰을 남겨 다음에 다시 시도한다.
 * - 개발 빌드에서 EXPO_PUBLIC_DEV_USER_ID가 있으면, 리프레시 토큰이 없을 때 개발 서버의 임시 토큰으로 로그인한다.
 * - 세션을 지운 뒤에 끝난 재발급은 결과를 버린다. 로그아웃한 세션이 되살아나지 않게 하기 위해서다.
 */
import * as SecureStore from 'expo-secure-store';

import { ApiError, configureApiClient } from '@/shared/api/client';
import { queryClient } from '@/shared/api/query-client';

import { issueDevToken, logout, reissueTokens } from './api';
import { getDevUserId } from './dev-user';
import { useSessionStore } from './session-store';
import { signOutFromSocialProviders } from './social-sign-in';
import type { AuthLoginResponse, AuthTokens } from './types';

export const REFRESH_TOKEN_KEY = 'tooplay.refreshToken';
/** 로그인한 회원 id. 토큰이 아니지만 세션과 함께 남기고 함께 지운다 */
export const USER_ID_KEY = 'tooplay.userId';

/**
 * 잠금 해제 한 번 뒤부터 읽을 수 있게 한다. 푸시 처리처럼 화면이 잠긴 상태의 재발급을 위해서다.
 * THIS_DEVICE_ONLY: 기기 백업으로 다른 기기에 리프레시 토큰이 옮겨지지 않게 한다.
 * 예전 값(AFTER_FIRST_UNLOCK)으로 저장된 항목도 그대로 읽히고, 다음에 저장할 때 이 값으로 바뀐다(iOS 키체인은
 * 보관 범위가 달라도 같은 키를 찾고, expo-secure-store가 덮어쓸 때 보관 범위를 함께 바꾼다).
 */
const KEYCHAIN_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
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
 * 세션을 지울 때마다 1씩 늘린다. 재발급은 시작할 때 값을 기억해 두고, 끝났을 때 값이 바뀌었으면
 * (그 사이에 로그아웃했으면) 받은 토큰을 저장하지 않는다.
 */
let sessionEpoch = 0;

/** 재발급 중에 세션이 지워져 받은 토큰을 버렸다는 뜻 */
class SessionEndedError extends Error {}

/**
 * 로그인, 회원가입 완료, 재발급 응답을 저장하고 로그인 상태로 만든다.
 * 로그인과 가입 완료는 회원 id를 함께 넘긴다. 재발급은 넘기지 않으므로 저장해 둔 값을 읽는다.
 * 회원 id는 매번 다시 저장해 예전 보관 범위로 저장된 값도 KEYCHAIN_OPTIONS로 바꾼다.
 */
export async function saveSession({
  accessToken,
  refreshToken,
  userId,
}: AuthTokens & { userId?: number }) {
  if (refreshToken) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, KEYCHAIN_OPTIONS);
  }
  const resolvedUserId = userId ?? (await readUserId());
  if (resolvedUserId !== null) {
    await SecureStore.setItemAsync(USER_ID_KEY, String(resolvedUserId), KEYCHAIN_OPTIONS);
  }
  useSessionStore.setState({
    status: 'signedIn',
    accessToken,
    signup: null,
    userId: resolvedUserId,
  });
}

/**
 * 가입을 마친 토큰을 저장하고 로그인 상태로 만든다. 로그인 응답처럼 회원 id도 남기는데,
 * 가입 응답에는 없으니 소셜 로그인 때 받아 둔 가입 정보(signup)에서 꺼낸다(댓글 삭제 메뉴 등이 쓴다).
 */
export function completeSignup(tokens: AuthTokens) {
  return saveSession({ ...tokens, userId: useSessionStore.getState().signup?.userId });
}

/** 재발급으로 받은 토큰을 저장한다. 재발급을 시작한 뒤 세션이 지워졌으면 저장하지 않는다. */
async function saveReissuedSession(epoch: number, session: Parameters<typeof saveSession>[0]) {
  if (epoch !== sessionEpoch) throw new SessionEndedError();
  await saveSession(session);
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
  sessionEpoch += 1;
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, KEYCHAIN_OPTIONS);
  await SecureStore.deleteItemAsync(USER_ID_KEY, KEYCHAIN_OPTIONS);
  useSessionStore.setState({ status: 'signedOut', accessToken: null, signup: null, userId: null });
  queryClient.clear();
}

type RefreshResult = { accessToken: string } | { rejected: boolean };

/** 서버는 재발급 때 리프레시 토큰을 바꾼다. 같은 토큰으로 두 번 보내면 두 번째가 거절되므로 한 번만 보낸다. */
let inFlight: Promise<RefreshResult> | null = null;

/**
 * 개발 빌드 전용: 정해 둔 회원의 임시 액세스 토큰을 받아 로그인한다. 리프레시 토큰이 없으므로
 * 앱을 다시 열 때와 토큰이 만료될 때(60분)마다 새로 받는다. 개발 회원 id가 없으면 거절로 본다.
 */
async function issueDevSession(epoch: number): Promise<RefreshResult> {
  const userId = getDevUserId();
  if (userId === null) return { rejected: true };
  return settle(async () => {
    const { accessToken } = await issueDevToken(userId);
    await saveReissuedSession(epoch, { accessToken, userId });
    return accessToken;
  });
}

/**
 * 토큰을 받아 오는 일을 RefreshResult로 바꾼다. 서버가 거절하면 세션을 지운다.
 * 그 사이에 세션이 지워졌으면 이미 로그아웃 상태이니 거절로 보고 더 지우지 않는다.
 */
async function settle(getAccessToken: () => Promise<string>): Promise<RefreshResult> {
  try {
    return { accessToken: await getAccessToken() };
  } catch (error) {
    if (error instanceof SessionEndedError) return { rejected: true };
    if (isRejectedByServer(error)) {
      await clearSession();
      return { rejected: true };
    }
    return { rejected: false };
  }
}

async function reissue(): Promise<RefreshResult> {
  const epoch = sessionEpoch;
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, KEYCHAIN_OPTIONS);
  if (!refreshToken) return issueDevSession(epoch);
  return settle(async () => {
    const tokens = await reissueTokens(refreshToken);
    await saveReissuedSession(epoch, tokens);
    return tokens.accessToken;
  });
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

/**
 * 로그아웃. 서버 호출이 실패해도 기기의 세션은 지운다.
 * 기기의 Google 로그인도 끊어, 같은 기기에서 다음에 로그인할 때 계정을 다시 고르게 한다.
 */
export async function signOut() {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY, KEYCHAIN_OPTIONS);
  if (refreshToken) {
    await logout(refreshToken).catch(() => undefined);
  }
  await signOutFromSocialProviders().catch(() => undefined);
  await clearSession();
}

/** 앱 시작 때 한 번 불러 API 클라이언트가 이 파일의 토큰을 쓰게 한다. */
export function connectAuthToApiClient() {
  configureApiClient({
    getAccessToken: () => useSessionStore.getState().accessToken,
    refreshAccessToken,
  });
}
