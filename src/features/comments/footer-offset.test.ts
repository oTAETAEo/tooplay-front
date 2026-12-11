import { footerOffset, openListHeight } from './footer-offset';

describe('footerOffset', () => {
  // 시트 영역 높이 874, 시트 위쪽 262(70%), 머리 61, 아래 영역 110, 홈 인디케이터 34
  const base = {
    containerHeight: 874,
    sheetTop: 262,
    headerHeight: 61,
    footerHeight: 110,
    keyboardHeight: 0,
    safeBottom: 34,
    keyboardGap: 8,
  };

  test('키보드가 없으면 홈 인디케이터 위에 붙는다', () => {
    // 시트 안 머리 아래부터 잰 위치: 874 - 262 - 61 - 110 - 34
    expect(footerOffset(base)).toBe(407);
  });

  test('키보드가 올라오면 키보드 윗변에서 작은 여백만큼 위에 붙는다', () => {
    expect(footerOffset({ ...base, sheetTop: 62, keyboardHeight: 336 })).toBe(
      874 - 62 - 61 - 110 - (336 + 8),
    );
  });

  test('키보드가 올라오는 중에도 키보드 높이를 따라 이어서 움직인다', () => {
    // 키보드가 홈 인디케이터보다 낮게 올라온 동안에는 홈 인디케이터 위에 머문다
    expect(footerOffset({ ...base, keyboardHeight: 20 })).toBe(407);
    expect(footerOffset({ ...base, keyboardHeight: 100 })).toBe(874 - 262 - 61 - 110 - 108);
  });
});

describe('openListHeight', () => {
  test('처음 열린 높이에서 머리와 아래 영역 사이에 보이는 목록 높이를 준다', () => {
    // 시트 영역 812의 70% = 568.4에서 머리 61, 아래 영역 110, 홈 인디케이터 34를 뺀다
    expect(
      openListHeight({
        containerHeight: 812,
        openRatio: 0.7,
        headerHeight: 61,
        footerHeight: 110,
        safeBottom: 34,
      }),
    ).toBeCloseTo(812 * 0.7 - 61 - 110 - 34);
  });

  test('계산이 0보다 작아지면 0을 준다', () => {
    expect(
      openListHeight({
        containerHeight: 200,
        openRatio: 0.7,
        headerHeight: 61,
        footerHeight: 110,
        safeBottom: 34,
      }),
    ).toBe(0);
  });
});
