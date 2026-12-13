import * as SecureStore from 'expo-secure-store';

import { ApiError } from '@/shared/api/client';
import { queryClient } from '@/shared/api/query-client';

import { issueDevToken, logout, reissueTokens } from './api';
import { getDevUserId } from './dev-user';
import { signOutFromSocialProviders } from './social-sign-in';
import { useSessionStore } from './session-store';
import {
  REFRESH_TOKEN_KEY,
  USER_ID_KEY,
  applyLoginResponse,
  clearSession,
  completeSignup,
  refreshAccessToken,
  restoreSession,
  saveSession,
  signOut,
} from './token-store';

// 키체인(네이티브)과 서버 호출은 테스트에서 쓸 수 없어 메모리 가짜로 바꾼다.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK: 0,
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    __store: store,
  };
});
jest.mock('./api');
// 기본은 개발 회원 id가 없는 상태(지금까지의 동작). 개발 자동 로그인 테스트에서만 값을 준다.
jest.mock('./dev-user', () => ({ getDevUserId: jest.fn(() => null) }));
// 기기의 Google 로그인(네이티브)은 쓸 수 없어 가짜로 바꾼다.
jest.mock('./social-sign-in', () => ({
  signOutFromSocialProviders: jest.fn(async () => undefined),
}));

const keychain = (jest.requireMock('expo-secure-store') as { __store: Map<string, string> })
  .__store;
const mockedReissue = jest.mocked(reissueTokens);
const mockedLogout = jest.mocked(logout);
const mockedIssueDevToken = jest.mocked(issueDevToken);
const mockedDevUserId = jest.mocked(getDevUserId);
const mockedSocialSignOut = jest.mocked(signOutFromSocialProviders);

/** 나중에 직접 끝낼 수 있는 Promise. 재발급이 진행 중인 사이에 로그아웃하는 경우를 만든다 */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  keychain.clear();
  jest.clearAllMocks();
  mockedDevUserId.mockReturnValue(null);
  useSessionStore.setState({ status: 'restoring', accessToken: null, signup: null, userId: null });
  queryClient.clear();
});

describe('completeSignup', () => {
  test('가입 정보의 회원 id를 함께 남기고 가입 정보는 비운다', async () => {
    useSessionStore.setState({
      signup: { userId: 9, signupTempToken: 'temp', email: null },
    });

    await completeSignup({ accessToken: 'access-1', refreshToken: 'refresh-1' });

    expect(keychain.get(USER_ID_KEY)).toBe('9');
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedIn',
      accessToken: 'access-1',
      signup: null,
      userId: 9,
    });
  });
});

describe('saveSession', () => {
  test('리프레시 토큰은 키체인에, 액세스 토큰은 메모리에 두고 로그인 상태가 된다', async () => {
    await saveSession({ accessToken: 'access-1', refreshToken: 'refresh-1' });

    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-1');
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedIn',
      accessToken: 'access-1',
    });
  });

  test('키체인은 한 번 잠금 해제한 뒤부터 읽을 수 있고(백그라운드 재발급용) 백업으로 다른 기기에 옮겨지지 않게 저장한다', async () => {
    await saveSession({ accessToken: 'a', refreshToken: 'r' });

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(REFRESH_TOKEN_KEY, 'r', {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  });

  test('재발급 때 예전 보관 범위로 저장된 회원 id도 이 기기 전용으로 다시 저장한다', async () => {
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    keychain.set(USER_ID_KEY, '42');
    mockedReissue.mockResolvedValue({ accessToken: 'access-2', refreshToken: 'refresh-2' });

    await restoreSession();

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(USER_ID_KEY, '42', {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  });

  test('응답에 리프레시 토큰이 없으면(백엔드 A안 반영 전) 키체인의 기존 값을 지우지 않는다', async () => {
    keychain.set(REFRESH_TOKEN_KEY, 'old-refresh');

    await saveSession({ accessToken: 'access-1' });

    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('old-refresh');
    expect(useSessionStore.getState().accessToken).toBe('access-1');
  });
});

describe('restoreSession (앱 시작)', () => {
  test('저장된 리프레시 토큰이 없으면 서버에 묻지 않고 로그아웃 상태가 된다', async () => {
    await restoreSession();

    expect(mockedReissue).not.toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  test('저장된 토큰으로 재발급에 성공하면 로그인 상태가 되고 바뀐 리프레시 토큰을 저장한다', async () => {
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockResolvedValue({ accessToken: 'access-2', refreshToken: 'refresh-2' });

    await restoreSession();

    expect(mockedReissue).toHaveBeenCalledWith('refresh-1');
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedIn',
      accessToken: 'access-2',
    });
    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-2');
  });

  test('서버가 토큰을 거절하면(401) 저장된 토큰을 지우고 로그아웃 상태가 된다', async () => {
    keychain.set(REFRESH_TOKEN_KEY, 'expired');
    mockedReissue.mockRejectedValue(new ApiError(401, 'A005', '유효하지 않은 리프레시 토큰'));

    await restoreSession();

    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  test('네트워크 오류면 로그인 화면으로 보내되 저장된 토큰은 남겨 다음 실행에 다시 시도한다', async () => {
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'offline'));

    await restoreSession();

    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-1');
    expect(useSessionStore.getState().status).toBe('signedOut');
  });
});

describe('refreshAccessToken (사용 중 만료)', () => {
  test('새 액세스 토큰을 돌려주고 메모리 토큰을 바꾼다', async () => {
    useSessionStore.setState({ status: 'signedIn', accessToken: 'old' });
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockResolvedValue({ accessToken: 'new', refreshToken: 'refresh-2' });

    await expect(refreshAccessToken()).resolves.toBe('new');
    expect(useSessionStore.getState().accessToken).toBe('new');
  });

  test('동시에 여러 번 불러도 재발급 요청은 한 번만 보낸다(바뀐 토큰을 다시 쓰면 서버가 거절하므로)', async () => {
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockResolvedValue({ accessToken: 'new', refreshToken: 'refresh-2' });

    const results = await Promise.all([refreshAccessToken(), refreshAccessToken()]);

    expect(results).toEqual(['new', 'new']);
    expect(mockedReissue).toHaveBeenCalledTimes(1);
  });

  test('재발급이 거절되면 null을 돌려주고 로그아웃 상태가 된다', async () => {
    useSessionStore.setState({ status: 'signedIn', accessToken: 'old' });
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockRejectedValue(new ApiError(401, 'A005', 'invalid'));

    await expect(refreshAccessToken()).resolves.toBeNull();
    expect(useSessionStore.getState()).toMatchObject({ status: 'signedOut', accessToken: null });
  });

  test('네트워크 오류면 null을 돌려주지만 로그인 상태는 유지한다', async () => {
    useSessionStore.setState({ status: 'signedIn', accessToken: 'old' });
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'offline'));

    await expect(refreshAccessToken()).resolves.toBeNull();
    expect(useSessionStore.getState().status).toBe('signedIn');
    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-1');
  });
});

describe('로그아웃', () => {
  test('clearSession은 키체인, 메모리 토큰, 서버 데이터 캐시를 모두 비운다', async () => {
    await saveSession({ accessToken: 'a', refreshToken: 'r' });
    queryClient.setQueryData(['me'], { id: 1 });

    await clearSession();

    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(useSessionStore.getState()).toMatchObject({ status: 'signedOut', accessToken: null });
    expect(queryClient.getQueryData(['me'])).toBeUndefined();
  });

  test('signOut은 서버에 로그아웃을 알리고, 서버 호출이 실패해도 기기의 세션은 지운다', async () => {
    await saveSession({ accessToken: 'a', refreshToken: 'r' });
    mockedLogout.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'offline'));

    await signOut();

    expect(mockedLogout).toHaveBeenCalledWith('r');
    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  test('signOut은 기기의 Google 로그인도 끊는다(다음 로그인 때 계정을 다시 고르게)', async () => {
    await saveSession({ accessToken: 'a', refreshToken: 'r' });

    await signOut();

    expect(mockedSocialSignOut).toHaveBeenCalledTimes(1);
  });

  test('기기의 Google 로그아웃이 실패해도 앱 세션은 지운다', async () => {
    await saveSession({ accessToken: 'a', refreshToken: 'r' });
    mockedSocialSignOut.mockRejectedValueOnce(new Error('native failure'));

    await signOut();

    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  test('재발급이 끝나기 전에 로그아웃하면, 늦게 온 재발급 결과로 세션을 되살리지 않는다', async () => {
    await saveSession({ accessToken: 'old', refreshToken: 'refresh-1' });
    const reissue = deferred<{ accessToken: string; refreshToken: string }>();
    mockedReissue.mockReturnValueOnce(reissue.promise);

    const refreshing = refreshAccessToken();
    await signOut();
    reissue.resolve({ accessToken: 'access-2', refreshToken: 'refresh-2' });

    await expect(refreshing).resolves.toBeNull();
    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(useSessionStore.getState()).toMatchObject({ status: 'signedOut', accessToken: null });
  });

  test('개발 임시 토큰을 받는 사이에 세션을 지우면 그 토큰으로 로그인하지 않는다', async () => {
    mockedDevUserId.mockReturnValue(42);
    const issued = deferred<{ accessToken: string }>();
    mockedIssueDevToken.mockReturnValueOnce(issued.promise);

    const refreshing = refreshAccessToken();
    await clearSession();
    issued.resolve({ accessToken: 'dev-access' });

    await expect(refreshing).resolves.toBeNull();
    expect(useSessionStore.getState()).toMatchObject({ status: 'signedOut', accessToken: null });
  });
});

describe('applyLoginResponse (소셜 로그인 응답)', () => {
  const newMember = {
    isNewUser: true,
    accessToken: null,
    signupTempToken: 'temp-1',
    userId: 7,
    email: 'a@b.c',
    profileImage: null,
  };

  test('신규 회원이면 가입 정보만 기억하고 로그인 상태가 되지 않는다(약관, 프로필 등록으로 간다)', async () => {
    useSessionStore.setState({ status: 'signedOut' });

    await expect(applyLoginResponse(newMember)).resolves.toBe('signup');

    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedOut',
      accessToken: null,
      signup: { userId: 7, signupTempToken: 'temp-1', email: 'a@b.c' },
    });
    expect(keychain.size).toBe(0);
  });

  test('기존 회원이면 토큰을 저장하고 로그인 상태가 된다', async () => {
    const result = await applyLoginResponse({
      isNewUser: false,
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      signupTempToken: null,
      userId: 7,
      email: null,
      profileImage: null,
    });

    expect(result).toBe('signedIn');
    expect(keychain.get(REFRESH_TOKEN_KEY)).toBe('refresh-1');
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedIn',
      accessToken: 'access-1',
    });
  });

  test('가입을 마쳐 로그인 상태가 되면 기억해 둔 가입 정보를 지운다', async () => {
    await applyLoginResponse(newMember);

    await saveSession({ accessToken: 'access-1' });

    expect(useSessionStore.getState().signup).toBeNull();
  });

  test('로그아웃하면 가입 정보도 지운다', async () => {
    await applyLoginResponse(newMember);

    await clearSession();

    expect(useSessionStore.getState().signup).toBeNull();
  });
});

describe('내 회원 id', () => {
  const existingMember = {
    isNewUser: false,
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    signupTempToken: null,
    userId: 42,
    email: null,
    profileImage: null,
  };

  test('기존 회원이 로그인하면 회원 id를 키체인과 세션에 둔다', async () => {
    await applyLoginResponse(existingMember);

    expect(keychain.get(USER_ID_KEY)).toBe('42');
    expect(useSessionStore.getState().userId).toBe(42);
  });

  test('앱을 다시 열면(재발급) 키체인의 회원 id를 세션에 넣는다', async () => {
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    keychain.set(USER_ID_KEY, '42');
    mockedReissue.mockResolvedValueOnce({ accessToken: 'access-2', refreshToken: 'refresh-2' });

    await restoreSession();

    expect(useSessionStore.getState()).toMatchObject({ status: 'signedIn', userId: 42 });
  });

  test('예전에 로그인해 회원 id가 저장되지 않았으면 null이다', async () => {
    useSessionStore.setState({ userId: 7 });
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockResolvedValueOnce({ accessToken: 'access-2', refreshToken: 'refresh-2' });

    await restoreSession();

    expect(useSessionStore.getState()).toMatchObject({ status: 'signedIn', userId: null });
  });

  test('세션을 지우면 회원 id도 지운다', async () => {
    keychain.set(USER_ID_KEY, '42');
    useSessionStore.setState({ userId: 42 });

    await clearSession();

    expect(keychain.has(USER_ID_KEY)).toBe(false);
    expect(useSessionStore.getState().userId).toBeNull();
  });
});

describe('개발 빌드 자동 로그인(EXPO_PUBLIC_DEV_USER_ID)', () => {
  test('저장된 리프레시 토큰이 없고 개발 회원 id가 있으면 임시 토큰으로 로그인한다', async () => {
    mockedDevUserId.mockReturnValue(42);
    mockedIssueDevToken.mockResolvedValue({ accessToken: 'dev-access' });

    await restoreSession();

    expect(mockedIssueDevToken).toHaveBeenCalledWith(42);
    expect(useSessionStore.getState()).toMatchObject({
      status: 'signedIn',
      accessToken: 'dev-access',
      userId: 42,
    });
    // 임시 토큰은 리프레시 토큰이 없다. 키체인에 아무 토큰도 남기지 않는다
    expect(keychain.has(REFRESH_TOKEN_KEY)).toBe(false);
  });

  test('임시 토큰이 만료되면(A004) 임시 토큰을 다시 받는다', async () => {
    mockedDevUserId.mockReturnValue(42);
    useSessionStore.setState({ status: 'signedIn', accessToken: 'dev-old', userId: 42 });
    mockedIssueDevToken.mockResolvedValue({ accessToken: 'dev-new' });

    await expect(refreshAccessToken()).resolves.toBe('dev-new');
    expect(useSessionStore.getState().accessToken).toBe('dev-new');
  });

  test('저장된 리프레시 토큰이 있으면 그것을 먼저 쓰고 임시 토큰을 받지 않는다', async () => {
    mockedDevUserId.mockReturnValue(42);
    keychain.set(REFRESH_TOKEN_KEY, 'refresh-1');
    mockedReissue.mockResolvedValue({ accessToken: 'access-2', refreshToken: 'refresh-2' });

    await restoreSession();

    expect(mockedIssueDevToken).not.toHaveBeenCalled();
    expect(useSessionStore.getState().accessToken).toBe('access-2');
  });

  test('서버가 임시 토큰을 거절하면(없는 회원 등) 로그아웃 상태로 로그인 화면을 보여 준다', async () => {
    mockedDevUserId.mockReturnValue(999);
    mockedIssueDevToken.mockRejectedValue(new ApiError(404, 'U001', 'not found'));

    await restoreSession();

    expect(useSessionStore.getState().status).toBe('signedOut');
  });

  test('개발 회원 id가 없으면(출시 빌드 포함) 임시 토큰을 받지 않는다', async () => {
    await restoreSession();

    expect(mockedIssueDevToken).not.toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe('signedOut');
  });
});
