import { hexToHsv, hsvToHex, isLightColor, readableTextOn } from './text-color';

describe('hsvToHex', () => {
  test.each([
    [{ h: 0, s: 1, v: 1 }, '#FF0000'],
    [{ h: 120, s: 1, v: 1 }, '#00FF00'],
    [{ h: 240, s: 1, v: 1 }, '#0000FF'],
    [{ h: 0, s: 0, v: 1 }, '#FFFFFF'],
    [{ h: 200, s: 0.5, v: 0 }, '#000000'],
    [{ h: 360, s: 1, v: 1 }, '#FF0000'],
  ])('%o → %s', (hsv, hex) => {
    expect(hsvToHex(hsv)).toBe(hex);
  });
});

describe('hexToHsv', () => {
  test('색 줄의 빨강을 색조·채도·밝기로 바꾸고 다시 같은 색이 된다', () => {
    const hsv = hexToHsv('#FF4858');
    expect(hsv.h).toBeCloseTo(354.8, 0);
    expect(hsv.s).toBeCloseTo(0.718, 2);
    expect(hsv.v).toBe(1);
    expect(hsvToHex(hsv)).toBe('#FF4858');
  });

  test('회색은 색조를 0으로 둔다', () => {
    expect(hexToHsv('#808080')).toEqual({ h: 0, s: 0, v: 128 / 255 });
  });

  test('소문자와 # 없는 값도 읽는다', () => {
    expect(hexToHsv('00a2f8')).toEqual(hexToHsv('#00A2F8'));
  });
});

describe('밝은 색 판단', () => {
  test('흰색, 노랑은 밝고 검정, 파랑, 보라는 어둡다', () => {
    expect(isLightColor('#FFFFFF')).toBe(true);
    expect(isLightColor('#FFC948')).toBe(true);
    expect(isLightColor('#000000')).toBe(false);
    expect(isLightColor('#00A2F8')).toBe(false);
    expect(isLightColor('#BB2EC5')).toBe(false);
  });

  test('배경을 깐 글자는 밝은 배경 위에서 어두운 색, 어두운 배경 위에서 밝은 색이다', () => {
    const look = { light: 'L', dark: 'D' };
    expect(readableTextOn('#FFFFFF', look)).toBe('D');
    expect(readableTextOn('#BB2EC5', look)).toBe('L');
  });
});
