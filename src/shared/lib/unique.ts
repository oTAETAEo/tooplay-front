/**
 * 같은 id가 두 번 나오면 먼저 온 것만 남긴다.
 * 피드는 페이지로 나눠 받아서, 그사이 새 글이 올라오면 앞 페이지 끝 글이 다음 페이지에 또 온다.
 * 같은 key가 두 번 나오면 목록이 깨진다.
 */
export function uniqueById<T extends { id: number | string }>(items: readonly T[]): T[] {
  const seen = new Set<T['id']>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}
