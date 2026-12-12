import { formatDuration, formatPace } from './workout-format';

describe('운동 기록 표시', () => {
  test('운동 시간은 한 시간이 넘으면 시:분:초, 아니면 분:초', () => {
    expect(formatDuration(4350)).toBe('1:12:30');
    expect(formatDuration(1830)).toBe('30:30');
  });

  test('페이스는 분/km 소수를 분과 초로 바꾼다', () => {
    expect(formatPace(5.5)).toBe(`5'30"`);
    expect(formatPace(4.999)).toBe(`5'00"`); // 초가 60으로 반올림되면 분을 올린다
  });
});
