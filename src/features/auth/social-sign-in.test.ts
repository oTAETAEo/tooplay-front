import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';

import {
  getAppleIdentityToken,
  getGoogleAccessToken,
  signOutFromSocialProviders,
} from './social-sign-in';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn: jest.fn(),
    getTokens: jest.fn(),
    signOut: jest.fn().mockResolvedValue(null),
  },
  isCancelledResponse: (response: { type: string }) => response.type === 'cancelled',
}));
jest.mock('expo-apple-authentication', () => ({
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

const google = jest.mocked(GoogleSignin);
const appleSignIn = jest.mocked(AppleAuthentication.signInAsync);

beforeEach(() => jest.clearAllMocks());

describe('getGoogleAccessToken', () => {
  test('우리 iOS 클라이언트로 로그인하고 Google 액세스 토큰을 돌려준다', async () => {
    google.signIn.mockResolvedValue({ type: 'success', data: {} } as never);
    google.getTokens.mockResolvedValue({ accessToken: 'g-access', idToken: 'g-id' });

    await expect(getGoogleAccessToken()).resolves.toBe('g-access');

    expect(google.configure).toHaveBeenCalledWith(
      expect.objectContaining({
        iosClientId: '670175915904-ntut3cn77r1pt884ldd7immau86dur6i.apps.googleusercontent.com',
      }),
    );
  });

  test('사용자가 창을 닫으면 null을 돌려주고 토큰을 묻지 않는다', async () => {
    google.signIn.mockResolvedValue({ type: 'cancelled', data: null } as never);

    await expect(getGoogleAccessToken()).resolves.toBeNull();
    expect(google.getTokens).not.toHaveBeenCalled();
  });
});

describe('getAppleIdentityToken', () => {
  test('이메일을 요청해 로그인하고 identity token을 돌려준다', async () => {
    appleSignIn.mockResolvedValue({ identityToken: 'apple-jwt' } as never);

    await expect(getAppleIdentityToken()).resolves.toBe('apple-jwt');
    expect(appleSignIn).toHaveBeenCalledWith({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
  });

  test('사용자가 취소하면(ERR_REQUEST_CANCELED) null을 돌려준다', async () => {
    appleSignIn.mockRejectedValue(
      Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }),
    );

    await expect(getAppleIdentityToken()).resolves.toBeNull();
  });

  test('identity token이 없으면 실패로 본다', async () => {
    appleSignIn.mockResolvedValue({ identityToken: null } as never);

    await expect(getAppleIdentityToken()).rejects.toThrow();
  });
});

describe('signOutFromSocialProviders', () => {
  test('기기의 Google 로그인을 끊는다', async () => {
    await signOutFromSocialProviders();

    expect(google.signOut).toHaveBeenCalledTimes(1);
  });
});
