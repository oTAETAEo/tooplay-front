import { formatAxisPosition, formatStatValue } from './format';

describe('상세 표시 함수', () => {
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
