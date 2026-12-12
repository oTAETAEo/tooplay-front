import { router } from 'expo-router';

import { isMe, openProfile } from './profile-routes';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

afterEach(() => jest.clearAllMocks());

describe('isMe', () => {
  test('작성자 id가 내 id와 같을 때만 true', () => {
    expect(isMe(7, 7)).toBe(true);
    expect(isMe(8, 7)).toBe(false);
  });

  test('내 id나 작성자 id를 모르면 false', () => {
    expect(isMe(7, null)).toBe(false);
    expect(isMe(undefined, 7)).toBe(false);
    expect(isMe(null, null)).toBe(false);
  });
});

describe('openProfile', () => {
  test('탭 위에 그 회원의 프로필 화면을 쌓는다', () => {
    openProfile(7);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]',
      params: { userId: '7' },
    });
  });
});
