/**
 * 같은 key가 두 번 나오면 먼저 온 것만 남긴다(순서는 지킨다).
 * 목록은 페이지로 나눠 받아서, 그사이 새 글이 올라오면 앞 페이지 끝 글이 다음 페이지에 또 온다.
 * 같은 key가 두 번 나오면 목록이 깨진다.
 */
export function uniqueBy<T, K>(items: readonly T[], keyOf: (item: T) => K): T[] {
  const seen = new Set<K>();
  return items.filter((item) => {
    const key = keyOf(item);
    return seen.has(key) ? false : (seen.add(key), true);
  });
}

/** id로 중복을 뺀다(uniqueBy의 줄임) */
export function uniqueById<T extends { id: number | string }>(items: readonly T[]): T[] {
  return uniqueBy(items, (item) => item.id);
}
