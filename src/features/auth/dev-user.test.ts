import { getDevUserId } from './dev-user';

describe('getDevUserId (개발 빌드 자동 로그인 회원)', () => {
  test('개발 빌드에서 회원 id가 있으면 숫자로 돌려준다', () => {
    expect(getDevUserId(true, '42')).toBe(42);
  });

  test('출시 빌드(__DEV__ false)에서는 값이 있어도 쓰지 않는다', () => {
    expect(getDevUserId(false, '42')).toBeNull();
  });

  test('비었거나 양의 정수가 아니면 쓰지 않는다', () => {
    expect(getDevUserId(true, undefined)).toBeNull();
    expect(getDevUserId(true, '')).toBeNull();
    expect(getDevUserId(true, 'abc')).toBeNull();
    expect(getDevUserId(true, '0')).toBeNull();
    expect(getDevUserId(true, '1.5')).toBeNull();
  });
});
