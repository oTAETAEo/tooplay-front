import { keepTogether } from './keep-together';

describe('keepTogether', () => {
  test('띄어쓰기를 줄이 바뀌지 않는 공백으로 바꾸고 글자 사이도 붙인다', () => {
    expect(keepTogether('3일 전')).toBe('3⁠일⁠ ⁠전');
  });

  test('날짜도 가운데에서 끊기지 않는다', () => {
    const joined = keepTogether('2026. 6. 8.');
    expect(joined).not.toMatch(/ /);
    expect(joined.replace(/⁠/g, '').replace(/ /g, ' ')).toBe('2026. 6. 8.');
  });

  test('띄어쓰기 없는 일본어도 글자 사이에서 끊기지 않는다', () => {
    expect(keepTogether('2時間前')).toBe('2⁠時⁠間⁠前');
  });

  test('빈 문자열은 그대로', () => {
    expect(keepTogether('')).toBe('');
  });
});
