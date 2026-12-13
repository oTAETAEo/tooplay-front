import { deleteButtonScale } from './delete-action-motion';

describe('deleteButtonScale', () => {
  // 인스타그램 화면 녹화(428pt 기기)에서 잰 값: 줄이 약 26pt 밀리면 휴지통이 나오기 시작해
  // 62pt에서 다 커진다. 그사이는 밀린 거리에 비례한다.
  test('조금 밀었을 때는 휴지통이 보이지 않는다', () => {
    expect(deleteButtonScale(0)).toBe(0);
    expect(deleteButtonScale(26)).toBe(0);
  });

  test('밀린 거리에 따라 커진다', () => {
    expect(deleteButtonScale(44)).toBeCloseTo(0.5);
  });

  test('다 나온 뒤로는 더 커지지 않는다', () => {
    expect(deleteButtonScale(62)).toBe(1);
    expect(deleteButtonScale(300)).toBe(1);
  });
});
