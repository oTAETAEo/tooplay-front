import { formatCount, formatDistanceKm } from './number-format';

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
