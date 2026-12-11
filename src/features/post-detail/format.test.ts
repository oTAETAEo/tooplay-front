import { formatAxisPosition, formatDuration, formatPace, formatStatValue } from './format';

describe('상세 표시 함수', () => {
  test('운동 시간은 한 시간이 넘으면 시:분:초, 아니면 분:초', () => {
    expect(formatDuration(4350)).toBe('1:12:30');
    expect(formatDuration(1830)).toBe('30:30');
  });

  test('페이스는 분/km 소수를 분과 초로 바꾼다', () => {
    expect(formatPace(5.5)).toBe(`5'30"`);
    expect(formatPace(4.999)).toBe(`5'00"`); // 초가 60으로 반올림되면 분을 올린다
  });

  test('기록 카드 값은 key에 따라 다르게 보여준다', () => {
    expect(formatStatValue({ key: 'distance', label: '거리', value: 42.5, unit: 'km' })).toEqual({
      value: '42.5',
      unit: 'km',
    });
    expect(
      formatStatValue({ key: 'moving_time', label: '운동시간', value: 4350, unit: 's' }),
    ).toEqual({ value: '1:12:30', unit: null });
    expect(
      formatStatValue({ key: 'avg_pace', label: '평균 페이스', value: 5.5, unit: '/km' }),
    ).toEqual({ value: `5'30"`, unit: '/km' });
    expect(formatStatValue({ key: 'calories', label: '칼로리', value: 1345, unit: 'Cal' })).toEqual(
      { value: '1,345', unit: 'Cal' },
    );
    expect(formatStatValue({ key: 'steps', label: '걸음 수', value: null, unit: 'steps' })).toEqual(
      { value: '-', unit: 'steps' },
    );
  });

  test('그래프 가로축 위치는 숫자 문자열만 돌려준다', () => {
    expect(formatAxisPosition(2520, 'sec')).toBe('42'); // 분
    expect(formatAxisPosition(12340, 'm')).toBe('12.3'); // km
    expect(formatAxisPosition(60, null)).toBe('');
  });
});
