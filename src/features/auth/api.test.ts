import { api } from '@/shared/api/client';

import { issueDevToken, logout, reissueTokens, socialLogin } from './api';

jest.mock('@/shared/api/client', () => ({ api: { post: jest.fn() } }));
const post = jest.mocked(api.post);

beforeEach(() => jest.clearAllMocks());

describe('인증 API', () => {
  test('재발급과 소셜 로그인은 액세스 토큰 없이 보낸다', async () => {
    await reissueTokens('refresh-1');
    await socialLogin({ provider: 'GOOGLE', accessToken: 'google-token' });

    expect(post).toHaveBeenCalledWith(
      '/api/v1/auth/reissue',
      { refreshToken: 'refresh-1' },
      { skipAuth: true },
    );
    expect(post).toHaveBeenCalledWith(
      '/api/v1/auth/social/login',
      { provider: 'GOOGLE', accessToken: 'google-token' },
      { skipAuth: true },
    );
  });

  // 백엔드는 /logout에 액세스 토큰을 요구한다(공개 URL이 아님). 빼고 보내면 401 A001로 거절되어
  // 서버의 리프레시 토큰과 FCM 토큰이 지워지지 않는다.
  test('로그아웃은 액세스 토큰을 붙여 보낸다', async () => {
    await logout('refresh-1');

    expect(post).toHaveBeenCalledWith('/api/v1/auth/logout', { refreshToken: 'refresh-1' });
  });

  // 개발 서버 전용(member-dev-controller). 회원 id를 쿼리로 보내고 액세스 토큰만 받는다.
  test('개발용 임시 토큰은 회원 id를 쿼리로 보내고 액세스 토큰 없이 보낸다', async () => {
    await issueDevToken(42);

    expect(post).toHaveBeenCalledWith('/api/v1/users/temp-token', undefined, {
      params: { userId: 42 },
      skipAuth: true,
    });
  });
});
