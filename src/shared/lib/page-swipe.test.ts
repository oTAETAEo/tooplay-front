import { clampPageDrag, pageSwipeActiveOffsetX, pageSwipeTarget } from './page-swipe';

const WIDTH = 360;

describe('pageSwipeTarget', () => {
  test('왼쪽으로 화면 폭의 1/4 넘게 밀면 다음 장, 오른쪽이면 앞 장으로 간다', () => {
    expect(pageSwipeTarget(1, 5, -100, 0, WIDTH)).toBe(2);
    expect(pageSwipeTarget(1, 5, 100, 0, WIDTH)).toBe(0);
  });

  test('조금만 밀어도 빠르게 튕기면 넘어간다', () => {
    expect(pageSwipeTarget(3, 5, -30, -800, WIDTH)).toBe(4);
    expect(pageSwipeTarget(3, 5, 30, 800, WIDTH)).toBe(2);
  });

  test('조금 밀고 천천히 놓거나, 민 방향과 반대로 튕기며 놓으면 그대로다', () => {
    expect(pageSwipeTarget(1, 5, -60, -100, WIDTH)).toBe(1);
    expect(pageSwipeTarget(1, 5, -120, 800, WIDTH)).toBe(1);
  });

  test('첫 장과 끝 장 밖으로는 넘어가지 않는다', () => {
    expect(pageSwipeTarget(0, 2, 200, 900, WIDTH)).toBe(0);
    expect(pageSwipeTarget(1, 2, -200, -900, WIDTH)).toBe(1);
  });
});

describe('clampPageDrag', () => {
  test('옆 장이 있는 쪽으로는 화면 폭까지만 따라간다', () => {
    expect(clampPageDrag(1, 3, -500, WIDTH)).toBe(-WIDTH);
    expect(clampPageDrag(1, 3, 500, WIDTH)).toBe(WIDTH);
    expect(clampPageDrag(1, 3, -80, WIDTH)).toBe(-80);
  });

  test('옆 장이 없는 쪽으로는 움직이지 않는다', () => {
    expect(clampPageDrag(0, 2, 80, WIDTH)).toBe(0);
    expect(clampPageDrag(1, 2, -80, WIDTH)).toBe(0);
  });
});

describe('pageSwipeActiveOffsetX', () => {
  // 옆 장이 있는 쪽으로만 끌기를 시작한다. 반대쪽 끌기는 다른 제스처(밀어서 뒤로 가기 등)에 남긴다
  test('첫 장은 왼쪽으로, 끝 장은 오른쪽으로 끌 때만 시작한다', () => {
    expect(pageSwipeActiveOffsetX(0, 2)).toBeLessThan(0);
    expect(pageSwipeActiveOffsetX(1, 2)).toBeGreaterThan(0);
  });

  test('가운데 장은 양쪽 모두 시작한다', () => {
    const offset = pageSwipeActiveOffsetX(1, 3);
    expect(Array.isArray(offset)).toBe(true);
  });
});
