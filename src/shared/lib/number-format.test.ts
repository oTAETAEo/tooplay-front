import { setupI18n } from '@/shared/i18n';

import { formatCompactCount, formatCount, formatDistanceKm } from './number-format';

// 큰 수 단위(만, 万)는 문구 파일에서 읽는다.
beforeAll(() => setupI18n('ko'));

describe('운동 기록 숫자', () => {
  test('거리는 소수 한 자리, 천 단위 쉼표', () => {
    expect(formatDistanceKm(227.94)).toBe('227.9');
    expect(formatDistanceKm(1234.5)).toBe('1,234.5');
    expect(formatDistanceKm(5)).toBe('5.0');
  });

  test('나머지 수는 천 단위 쉼표', () => {
    expect(formatCount(2227)).toBe('2,227');
    expect(formatCount(0)).toBe('0');
  });
});

describe('formatCompactCount', () => {
  test('한국어는 만, 억 단위로 줄인다', () => {
    expect(formatCompactCount(8312, 'ko')).toBe('8,312');
    expect(formatCompactCount(10000, 'ko')).toBe('1만');
    expect(formatCompactCount(338000, 'ko')).toBe('33.8만');
    expect(formatCompactCount(4050000, 'ko')).toBe('405만');
    expect(formatCompactCount(10220000, 'ko')).toBe('1,022만');
    expect(formatCompactCount(120000000, 'ko')).toBe('1.2억');
  });

  test('소수 한 자리는 반올림하지 않고 버린다', () => {
    expect(formatCompactCount(33890, 'ko')).toBe('3.3만');
  });

  test('일본어는 万, 億 단위로 줄인다', () => {
    expect(formatCompactCount(4050000, 'ja')).toBe('405万');
    expect(formatCompactCount(120000000, 'ja')).toBe('1.2億');
  });
});
