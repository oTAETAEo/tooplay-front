/**
 * 줄을 밀 때 휴지통이 나오는 모양. 인스타그램 알림 화면 녹화(428pt 기기, 48fps)에서 잰 값이다.
 * 휴지통은 제자리(오른쪽 끝에서 38pt 안쪽이 가운데)에서 작게 시작해, 줄이 밀린 거리에 비례해 커진다.
 * 닫힐 때도 같은 길을 거꾸로 따라 작아지며 사라진다.
 */

/** 줄이 이만큼 밀리기 전에는 휴지통이 보이지 않는다. 녹화에서 크기 45%일 때 43pt, 61%일 때 48.5pt를 이어 잰 시작점 */
const APPEAR_START = 26;
/** 줄이 이만큼 밀리면 휴지통이 다 커진다. 녹화에서 크기가 100%가 된 프레임의 밀린 거리 */
const APPEAR_END = 62;

/** 줄이 왼쪽으로 밀린 거리(pt, 양수)에 맞는 휴지통 크기 비율(0~1) */
export function deleteButtonScale(revealed: number): number {
  'worklet';
  const ratio = (revealed - APPEAR_START) / (APPEAR_END - APPEAR_START);
  return Math.min(1, Math.max(0, ratio));
}
