type FooterOffsetInput = {
  /** 시트를 담은 영역 높이. gorhom은 창에서 topInset(상태 표시줄)을 뺀 영역에 시트를 놓는다 */
  containerHeight: number;
  /** 그 영역 안에서 시트 위쪽 끝의 위치(useBottomSheet의 animatedPosition). 시트가 오르내리는 동안 매 프레임 바뀐다 */
  sheetTop: number;
  /** 시트 머리(손잡이) 높이. 아래 영역은 머리 아래부터 놓인다 */
  headerHeight: number;
  /** 이모지 줄과 입력창 높이 */
  footerHeight: number;
  /** 지금 키보드가 화면 아래를 가린 높이. 키보드가 오르내리는 동안 매 프레임 바뀐다 */
  keyboardHeight: number;
  /** 홈 인디케이터 높이 */
  safeBottom: number;
  /** 키보드가 있을 때 입력창과 키보드 사이 여백 */
  keyboardGap: number;
};

/**
 * 댓글 시트 아래 영역(이모지 줄, 입력창)을 머리 아래에서 얼마나 내려 둘지.
 *
 * gorhom의 BottomSheetFooter는 키보드가 오르내리기 시작하는 순간 키보드 높이만큼 한 번에 옮겨서,
 * 천천히 움직이는 키보드와 시트보다 먼저 움직여 보였다. 키보드와 시트의 지금 위치로 매 프레임 계산한다.
 * 아래 여백은 키보드가 홈 인디케이터보다 높아지는 순간부터 키보드를 따라가서 끊기지 않는다.
 */
export function footerOffset({
  containerHeight,
  sheetTop,
  headerHeight,
  footerHeight,
  keyboardHeight,
  safeBottom,
  keyboardGap,
}: FooterOffsetInput) {
  'worklet';
  const bottom = Math.max(safeBottom, keyboardHeight > 0 ? keyboardHeight + keyboardGap : 0);
  return containerHeight - sheetTop - headerHeight - footerHeight - bottom;
}

type OpenListHeightInput = {
  /** 시트가 놓이는 영역의 높이(창 높이 - 상태 표시줄) */
  containerHeight: number;
  /** 처음 열 때의 높이 비율(0.7 = 70%) */
  openRatio: number;
  headerHeight: number;
  footerHeight: number;
  /** 홈 인디케이터 높이. 아래 영역이 이만큼 떠 있다 */
  safeBottom: number;
};

/**
 * 처음 열린 높이에서 머리와 아래 영역 사이에 보이는 목록 높이.
 * gorhom은 목록을 끝까지 올린 높이로 그리므로, 빈 화면 문구를 보이는 영역 가운데에 두려고 쓴다.
 */
export function openListHeight({
  containerHeight,
  openRatio,
  headerHeight,
  footerHeight,
  safeBottom,
}: OpenListHeightInput) {
  return Math.max(0, containerHeight * openRatio - headerHeight - footerHeight - safeBottom);
}
