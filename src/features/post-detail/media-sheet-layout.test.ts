import {
  bodyOpacity,
  isSwipeUp,
  mapBottomInset,
  photoOffset,
  sheetSnapPoints,
  toggleTop,
} from './media-sheet-layout';

describe('sheetSnapPoints', () => {
  test('아래는 손잡이 + 홈 표시줄, 중간은 4:5 아래, 위는 상태 표시줄 아래', () => {
    expect(
      sheetSnapPoints({ containerHeight: 874, heroHeight: 503, topInset: 62, bottomInset: 34 }),
    ).toEqual([63, 371, 812]);
  });

  test('iPhone SE(667)에서도 중간이 아래보다 크다', () => {
    const [peek, mid] = sheetSnapPoints({
      containerHeight: 667,
      heroHeight: 469,
      topInset: 20,
      bottomInset: 0,
    });
    expect(mid).toBeGreaterThan(peek);
  });
});

describe('photoOffset', () => {
  test('중간에서는 0, 시트 위 공간 가운데로, 위로 올라가도 음수가 아니다', () => {
    expect(photoOffset(503, 503)).toBe(0);
    expect(photoOffset(815, 503)).toBe(156);
    expect(photoOffset(62, 503)).toBe(0);
  });
});

test('toggleTop은 시트 윗변 12 위에 버튼(40)을 둔다', () => {
  expect(toggleTop(503)).toBe(451);
});

test('mapBottomInset은 위에서 중간 값을 쓴다', () => {
  expect(mapBottomInset(0, [59, 371, 812])).toBe(59);
  expect(mapBottomInset(1, [59, 371, 812])).toBe(371);
  expect(mapBottomInset(2, [59, 371, 812])).toBe(371);
});

describe('bodyOpacity', () => {
  // 화면 874, 아래 높이 63이면 아래 상태의 시트 윗변은 811
  test('아래 상태에서는 본문이 보이지 않고, 80 올라오면 다 보인다', () => {
    expect(bodyOpacity(811, 811)).toBe(0);
    expect(bodyOpacity(771, 811)).toBe(0.5);
    expect(bodyOpacity(731, 811)).toBe(1);
    expect(bodyOpacity(503, 811)).toBe(1);
    expect(bodyOpacity(830, 811)).toBe(0);
  });
});

describe('isSwipeUp', () => {
  test('위로 40 이상 쓸었거나, 짧아도 위로 빠르게(초당 500) 튕기면 올린다', () => {
    expect(isSwipeUp(-40, 0)).toBe(true);
    expect(isSwipeUp(-12, -500)).toBe(true);
    expect(isSwipeUp(-39, -100)).toBe(false);
  });

  test('아래로 끝났으면 빠르게 튕겨도 올리지 않는다', () => {
    expect(isSwipeUp(20, -800)).toBe(false);
    expect(isSwipeUp(60, 0)).toBe(false);
  });
});
