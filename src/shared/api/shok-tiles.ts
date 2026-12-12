import { useInfiniteQuery, type InfiniteData, type QueryClient } from '@tanstack/react-query';

import { api } from './client';
import { subscribePostEdits } from './post-edit-events';
import { subscribePostRemovals } from './post-removal';

/** 쇽 격자 한 칸의 미리보기 미디어 */
export type ShokTileMedia = {
  mediaId: number;
  type: 'PHOTO' | 'VIDEO';
  previewUrl: string | null;
  videoUrl: string | null;
};

/** 쇽 격자 한 칸. 쇽 검색은 서버가 viewCount를 더할 때까지 없을 수 있어 null을 받는다 */
export type ShokTile = {
  postId: number;
  previewMedia: ShokTileMedia | null;
  viewCount: number | null;
};

export type ShokTilePage = {
  posts: ShokTile[];
  nextCursor: string | null;
  hasNext: boolean;
};

/** 격자의 출처. keyword가 없으면 둘러보기 */
export type ShokTileSource = { keyword?: string };

export const SHOK_TILE_PAGE_SIZE = 30;

/** GET /api/v1/post/shok/explore. 둘러보기 */
export function getShokExplore(cursor?: string) {
  return api.get<ShokTilePage>('/api/v1/post/shok/explore', {
    params: { cursor, size: SHOK_TILE_PAGE_SIZE },
  });
}

/** GET /api/v1/post/shok/search. 앞뒤 공백을 뺀 검색어로 찾는다 */
export function searchShoks(keyword: string, cursor?: string) {
  return api.get<ShokTilePage>('/api/v1/post/shok/search', {
    params: { keyword: keyword.trim(), cursor, size: SHOK_TILE_PAGE_SIZE },
  });
}

/** 공백과 `#`을 뺀 글자가 1자 이상이면 검색할 수 있다 */
export function isSearchableKeyword(keyword: string) {
  return keyword.replace(/[\s#]/g, '').length > 0;
}

export const shokTileKeys = {
  all: ['shokTiles'] as const,
  explore: () => ['shokTiles', 'explore'] as const,
  search: (keyword: string) => ['shokTiles', 'search', keyword] as const,
};

export function shokTileKeysFor(source: ShokTileSource) {
  return source.keyword === undefined
    ? shokTileKeys.explore()
    : shokTileKeys.search(source.keyword.trim());
}

/** 쇽 격자 목록. 새로고침은 화면이 refetch로만 한다(staleTime: Infinity) */
export function useShokTiles(source: ShokTileSource, options?: { enabled?: boolean }) {
  const keyword = source.keyword?.trim();
  return useInfiniteQuery({
    queryKey: shokTileKeysFor(source),
    queryFn: ({ pageParam }) =>
      source.keyword === undefined ? getShokExplore(pageParam) : searchShoks(keyword!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasNext ? (last.nextCursor ?? undefined) : undefined),
    staleTime: Infinity,
    enabled: options?.enabled ?? true,
  });
}

/** 앱 시작 때 한 번 불러, 아카이브하거나 지운 글을 둘러보기와 검색 격자에서 뺀다. 돌려준 함수를 부르면 그만 듣는다. */
export function connectShokTilesToPostRemovals(queryClient: QueryClient): () => void {
  return subscribePostRemovals((postId) => {
    queryClient.setQueriesData<InfiniteData<ShokTilePage, string | undefined>>(
      { queryKey: shokTileKeys.all },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            posts: page.posts.filter((tile) => tile.postId !== postId),
          })),
        },
    );
  });
}

/** 앱 시작 때 한 번 불러, 고친 글(쇽에서 빼거나 넣거나 미디어를 바꿈)이 격자에 맞게 모든 쇽 격자를 다시 받는다 */
export function connectShokTilesToPostEdits(queryClient: QueryClient): () => void {
  return subscribePostEdits(() => {
    queryClient.invalidateQueries({ queryKey: shokTileKeys.all });
  });
}
