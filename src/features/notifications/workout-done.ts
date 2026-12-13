/**
 * 운동 완료 시트를 지금 띄워도 되는지. 글 편집, 댓글·메뉴 시트, 프로필 편집처럼 하던 일을 가리는 화면이나
 * 이미 뜬 운동 완료 시트 위에서는 기다렸다가 그 화면을 나간 뒤 띄운다(ADR-0014 결정 12).
 */
const BLOCKING = [
  /^\/post\/[^/]+\/(edit|comments|menu)$/,
  /^\/profile-edit(\/|$)/,
  /^\/workout-done$/,
];

export function canPresentWorkoutSheet(pathname: string) {
  return !BLOCKING.some((pattern) => pattern.test(pathname));
}

/** 이번 실행에서 푸시를 눌러 연 새 운동 알림 중 가장 최근 id. 없으면 0 */
let newestFromPush = 0;

/**
 * 새 운동 푸시를 눌러 그 글 상세를 열었다고 남긴다. 그러면 감시 컴포넌트가 그 알림(과 그보다 오래된 알림)으로
 * 운동 완료 시트를 다시 띄우지 않고 읽음으로만 바꾼다(시트의 [기록보기]를 이미 누른 것과 같다).
 */
export function noteWorkoutOpenedFromPush(notificationId: number) {
  newestFromPush = Math.max(newestFromPush, notificationId);
}

export function newestWorkoutOpenedFromPush() {
  return newestFromPush;
}
