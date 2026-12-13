/** 라우트의 id 파라미터(`[postId]`, `[userId]` 등, 문자열)를 id로 바꾼다. 빈 값이나 양의 정수가 아니면 null */
export function parseRouteId(value: string | undefined) {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : null;
}
