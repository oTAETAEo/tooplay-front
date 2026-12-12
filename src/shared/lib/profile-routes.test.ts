import { router } from 'expo-router';

import { isMe, openProfile, parseUserId } from './profile-routes';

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

describe('parseUserId', () => {
  test('양의 정수 문자열만 id로, 나머지는 null', () => {
    expect(parseUserId('7')).toBe(7);
    expect(parseUserId(undefined)).toBeNull();
    expect(parseUserId('')).toBeNull();
    expect(parseUserId('0')).toBeNull();
    expect(parseUserId('-3')).toBeNull();
    expect(parseUserId('1.5')).toBeNull();
    expect(parseUserId('abc')).toBeNull();
  });
});
