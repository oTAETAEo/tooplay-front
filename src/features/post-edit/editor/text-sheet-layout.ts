/**
 * 텍스트 도구 시트 높이. 녹화에서 시트는 키보드 뒤에서 키보드와 함께 올라오고(탭 줄만 키보드 위로 보인다),
 * 글꼴·색 탭으로 바꿔 키보드가 내려가도 같은 높이로 남아 그 자리에 판을 보인다.
 * 워클릿(매 프레임)에서 부르므로 순수 함수로 둔다.
 */

/** 손잡이와 탭 줄 높이(녹화 402pt 너비 기준: 시트 윗변에서 키보드 윗변까지 약 88) */
export const TEXT_SHEET_HEADER = 88;
/** 키보드를 한 번도 보지 못했을 때 판 높이(안전 영역 제외, 아이폰 키보드 높이 어림값) */
export const TEXT_PANEL_FALLBACK = 300;

export type TextSheetTab = 'keyboard' | 'fonts' | 'color';

export function textSheetHeight({
  tab,
  keyboard,
  kept,
  safeBottom,
}: {
  tab: TextSheetTab;
  /** 지금 키보드 높이(오르내리는 중이면 그 순간 값) */
  keyboard: number;
  /** 지금까지 본 가장 높은 키보드 높이 */
  kept: number;
  safeBottom: number;
}): number {
  'worklet';
  const body =
    tab === 'keyboard'
      ? Math.max(keyboard, kept, safeBottom)
      : Math.max(kept, TEXT_PANEL_FALLBACK + safeBottom);
  return TEXT_SHEET_HEADER + body;
}
