import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  addRecentSearch,
  clearRecentSearches,
  deleteRecentSearch,
  getRecentSearches,
  searchUsers,
} from './api';
import type { RecentSearchPage } from './types';

type AllRecentData = InfiniteData<RecentSearchPage, string | undefined>;

const PREVIEW_SIZE = 10;
const ALL_PAGE_SIZE = 20;

export const searchKeys = {
  all: ['search'] as const,
  /** 모든 검색어의 사람 검색(무효화할 때 쓴다) */
  usersAll: () => ['search', 'users'] as const,
  users: (keyword: string) => ['search', 'users', keyword] as const,
  /** 최근 검색 미리보기와 전체 보기(무효화할 때 쓴다) */
  recentAll: () => ['search', 'recent'] as const,
  recent: (scope: 'preview' | 'all') => ['search', 'recent', scope] as const,
};

const recentRootKey = searchKeys.recentAll();
const emptyPage: RecentSearchPage = { items: [], nextCursor: null, hasNext: false };

/** 호출하는 쪽이 이미 다듬고 디바운스한 검색어를 넘긴다. 빈 검색어는 부르지 않는다. */
export function useUserSearch(keyword: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: searchKeys.users(keyword),
    queryFn: ({ pageParam }) => searchUsers(keyword, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) =>
      last.hasNext && last.nextCursor != null ? last.nextCursor : undefined,
    enabled: enabled && keyword !== '',
  });
}

/**
 * 최근 검색과 사람 검색을 무효화하는 함수(한 번만 만든다). 다른 화면에서 팔로우를 바꾸고 돌아오면
 * 관계 표시(팔로잉, 친구)를 맞추려고 부른다. 보이는 목록은 바로, 안 보이는 목록은 다음에 보일 때 다시 받는다.
 */
export function useRefreshSearchRelations() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: searchKeys.recentAll() });
    queryClient.invalidateQueries({ queryKey: searchKeys.usersAll() });
  }, [queryClient]);
}

/** 검색 첫 화면에 보이는 최근 검색 10개. 검색 화면은 최근 검색 상태일 때만 켠다 */
export function useRecentSearchPreview(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: searchKeys.recent('preview'),
    queryFn: () => getRecentSearches(undefined, PREVIEW_SIZE),
    enabled: options?.enabled ?? true,
  });
}

/** 최근 검색 전체 보기 */
export function useAllRecentSearches() {
  return useInfiniteQuery({
    queryKey: searchKeys.recent('all'),
    queryFn: ({ pageParam }) => getRecentSearches(pageParam, ALL_PAGE_SIZE),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.hasNext && last.nextCursor != null ? last.nextCursor : undefined,
  });
}

/** 기록 실패가 검색을 막으면 안 되니 에러는 조용히 넘긴다. */
export function useAddRecentSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addRecentSearch,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: recentRootKey }),
    onError: () => {},
  });
}

/** 두 캐시에서 먼저 빼고, 실패하면 찍어 둔 원래 값으로 되돌린다(같은 자리). */
export function useDeleteRecentSearch({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();
  const previewKey = searchKeys.recent('preview');
  const allKey = searchKeys.recent('all');

  return useMutation({
    mutationFn: deleteRecentSearch,
    onMutate: async (recentId: number) => {
      await queryClient.cancelQueries({ queryKey: recentRootKey });
      const previewBefore = queryClient.getQueryData<RecentSearchPage>(previewKey);
      const allBefore = queryClient.getQueryData<AllRecentData>(allKey);
      queryClient.setQueryData<RecentSearchPage>(previewKey, (data) =>
        data ? { ...data, items: data.items.filter((item) => item.recentId !== recentId) } : data,
      );
      queryClient.setQueryData<AllRecentData>(allKey, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.filter((item) => item.recentId !== recentId),
              })),
            }
          : data,
      );
      return { previewBefore, allBefore };
    },
    onError: (error, _recentId, context) => {
      queryClient.setQueryData(previewKey, context?.previewBefore);
      queryClient.setQueryData(allKey, context?.allBefore);
      onError?.(error);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: recentRootKey }),
  });
}

/** 성공하면 두 캐시를 빈 목록으로 바꾼다. */
export function useClearRecentSearches({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearRecentSearches,
    // 날아가는 최근 검색 요청이 끝나며 지운 줄을 되살리지 못하게 먼저 취소한다
    onMutate: () => queryClient.cancelQueries({ queryKey: recentRootKey }),
    onSuccess: () => {
      queryClient.setQueryData<RecentSearchPage>(searchKeys.recent('preview'), emptyPage);
      queryClient.setQueryData<AllRecentData>(searchKeys.recent('all'), {
        pages: [emptyPage],
        pageParams: [undefined],
      });
    },
    onError,
  });
}
