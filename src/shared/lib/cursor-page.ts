/**
 * 커서 목록(useInfiniteQuery)의 다음 쪽 커서. 끝이면(hasNext가 false거나 커서가 없으면) undefined.
 * 커서는 해석하지 않고 받은 값을 그대로 넘긴다(ADR-0003).
 */
export function nextCursor<C>(page: { hasNext: boolean; nextCursor: C | null }): C | undefined {
  return page.hasNext && page.nextCursor != null ? page.nextCursor : undefined;
}
