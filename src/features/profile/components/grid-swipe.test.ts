import { clampSwipe, swipeActiveOffsetX, swipeTargetTab } from './grid-swipe';

const WIDTH = 360;

describe('swipeTargetTab', () => {
  test('전체 탭에서 왼쪽으로 화면 폭의 1/4 넘게 밀면 쇽 탭으로 간다', () => {
    expect(swipeTargetTab('all', -100, 0, WIDTH)).toBe('shok');
  });

  test('쇽 탭에서 오른쪽으로 화면 폭의 1/4 넘게 밀면 전체 탭으로 간다', () => {
    expect(swipeTargetTab('shok', 100, 0, WIDTH)).toBe('all');
  });

  test('조금만 밀어도 빠르게 튕기면 넘어간다', () => {
    expect(swipeTargetTab('all', -30, -800, WIDTH)).toBe('shok');
    expect(swipeTargetTab('shok', 30, 800, WIDTH)).toBe('all');
  });

  test('조금 밀고 천천히 놓으면 그대로 둔다', () => {
    expect(swipeTargetTab('all', -60, -100, WIDTH)).toBeNull();
  });

  test('민 방향과 반대로 튕기며 놓으면 그대로 둔다', () => {
    expect(swipeTargetTab('all', -120, 800, WIDTH)).toBeNull();
  });

  test('옆 탭이 없는 쪽으로 밀면 그대로 둔다', () => {
    expect(swipeTargetTab('all', 200, 900, WIDTH)).toBeNull();
    expect(swipeTargetTab('shok', -200, -900, WIDTH)).toBeNull();
  });
});

describe('swipeActiveOffsetX', () => {
  // 옆 탭이 있는 쪽으로만 끌기를 시작한다. 반대쪽 끌기는 남겨 둬야 쌓인 프로필의 밀어서 뒤로 가기가 산다
  test('전체 탭은 왼쪽으로 끌 때만 시작한다', () => {
    expect(swipeActiveOffsetX('all')).toBeLessThan(0);
  });

  test('쇽 탭은 오른쪽으로 끌 때만 시작한다', () => {
    expect(swipeActiveOffsetX('shok')).toBeGreaterThan(0);
  });
});

describe('clampSwipe', () => {
  test('옆 탭 쪽으로는 화면 폭까지만 따라간다', () => {
    expect(clampSwipe('all', -500, WIDTH)).toBe(-WIDTH);
    expect(clampSwipe('shok', 500, WIDTH)).toBe(WIDTH);
    expect(clampSwipe('all', -80, WIDTH)).toBe(-80);
  });

  test('옆 탭이 없는 쪽으로는 움직이지 않는다', () => {
    expect(clampSwipe('all', 80, WIDTH)).toBe(0);
    expect(clampSwipe('shok', -80, WIDTH)).toBe(0);
  });
});
