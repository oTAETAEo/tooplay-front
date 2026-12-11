import { socialLogin } from './api';
import { signInWithProvider } from './social-login';
import { getAppleIdentityToken, getGoogleAccessToken } from './social-sign-in';
import { applyLoginResponse } from './token-store';

jest.mock('./api', () => ({ socialLogin: jest.fn() }));
jest.mock('./social-sign-in', () => ({
  getGoogleAccessToken: jest.fn(),
  getAppleIdentityToken: jest.fn(),
}));
jest.mock('./token-store', () => ({ applyLoginResponse: jest.fn() }));

const mockGoogle = jest.mocked(getGoogleAccessToken);
const mockApple = jest.mocked(getAppleIdentityToken);
const mockLogin = jest.mocked(socialLogin);
const mockApply = jest.mocked(applyLoginResponse);

const response = {
  isNewUser: true,
  accessToken: null,
  signupTempToken: 'temp',
  userId: 7,
  email: 'a@b.c',
  profileImage: null,
};

beforeEach(() => jest.clearAllMocks());

describe('signInWithProvider', () => {
  test('Google 토큰으로 서버에 로그인하고, 응답을 반영한 결과를 돌려준다', async () => {
    mockGoogle.mockResolvedValue('g-access');
    mockLogin.mockResolvedValue(response);
    mockApply.mockResolvedValue('signup');

    await expect(signInWithProvider('GOOGLE')).resolves.toBe('signup');

    expect(mockLogin).toHaveBeenCalledWith({ provider: 'GOOGLE', accessToken: 'g-access' });
    expect(mockApply).toHaveBeenCalledWith(response);
  });

  test('Apple은 identity token을 accessToken 자리에 보낸다', async () => {
    mockApple.mockResolvedValue('apple-jwt');
    mockLogin.mockResolvedValue({ ...response, isNewUser: false, accessToken: 'access' });
    mockApply.mockResolvedValue('signedIn');

    await expect(signInWithProvider('APPLE')).resolves.toBe('signedIn');

    expect(mockLogin).toHaveBeenCalledWith({ provider: 'APPLE', accessToken: 'apple-jwt' });
  });

  test('사용자가 로그인 창을 닫으면 서버에 묻지 않고 cancelled를 돌려준다', async () => {
    mockGoogle.mockResolvedValue(null);

    await expect(signInWithProvider('GOOGLE')).resolves.toBe('cancelled');
    expect(mockLogin).not.toHaveBeenCalled();
  });
});
