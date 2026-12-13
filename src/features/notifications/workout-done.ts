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
