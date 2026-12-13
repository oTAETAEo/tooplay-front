import { TEXT_SHEET_HEADER, TEXT_PANEL_FALLBACK, textSheetHeight } from './text-sheet-layout';

const base = { keyboard: 0, kept: 0, safeBottom: 34 };

test('처음 키보드가 올라오는 동안 시트는 키보드를 따라 올라온다', () => {
  expect(textSheetHeight({ ...base, tab: 'keyboard', keyboard: 120 })).toBe(
    TEXT_SHEET_HEADER + 120,
  );
  expect(textSheetHeight({ ...base, tab: 'keyboard', keyboard: 336, kept: 336 })).toBe(
    TEXT_SHEET_HEADER + 336,
  );
});

test('글꼴·색으로 바꿔 키보드가 내려가도 시트는 키보드 높이 그대로 남는다', () => {
  expect(textSheetHeight({ ...base, tab: 'fonts', keyboard: 80, kept: 336 })).toBe(
    TEXT_SHEET_HEADER + 336,
  );
  // 키보드 탭으로 돌아와 키보드가 다시 올라오는 동안에도 내려가지 않는다
  expect(textSheetHeight({ ...base, tab: 'keyboard', keyboard: 40, kept: 336 })).toBe(
    TEXT_SHEET_HEADER + 336,
  );
});

test('키보드가 한 번도 올라오지 않았으면(하드웨어 키보드) 탭 줄만, 판은 기본 높이로 연다', () => {
  expect(textSheetHeight({ ...base, tab: 'keyboard' })).toBe(TEXT_SHEET_HEADER + 34);
  expect(textSheetHeight({ ...base, tab: 'color' })).toBe(
    TEXT_SHEET_HEADER + TEXT_PANEL_FALLBACK + 34,
  );
});
