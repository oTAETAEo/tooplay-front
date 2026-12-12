import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { meKeys } from '@/shared/api/me';

import { getFollowList, removeFollower, unfollow } from './api';
import type { FollowPage, FollowTab } from './types';

type FollowListData = InfiniteData<FollowPage, number | undefined>;

export const followKeys = {
  all: ['follows'] as const,
  tab: (tab: FollowTab) => [...followKeys.all, tab] as const,
  list: (tab: FollowTab, keyword: string) => [...followKeys.tab(tab), keyword] as const,
};

/** 탭 하나의 목록. 검색어마다 따로 캐시하고, 끝은 hasNext로 판단한다. */
export function useFollowList(tab: FollowTab, keyword: string) {
  return useInfiniteQuery({
    queryKey: followKeys.list(tab, keyword),
    queryFn: ({ pageParam }) => getFollowList(tab, { keyword, cursor: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) =>
      last.hasNext && last.nextCursor != null ? last.nextCursor : undefined,
    // 검색어를 바꾸는 동안 목록이 로딩 화면으로 깜빡이지 않게 앞 결과를 보여 둔다
    placeholderData: keepPreviousData,
  });
}

/**
 * 팔로워 탭은 나를 팔로우하는 사람을 지우고(removeFollower), 팔로잉 탭은 언팔로우한다.
 * 그 줄을 그 탭의 모든 검색어 목록에서 먼저 빼고, 실패하면 되돌린다.
 * 끝나면 세 탭 목록과 내 프로필 숫자를 다시 받는다(맞팔이었다면 친구 목록도 바뀐다).
 */
export function useRemoveFollow(
  tab: 'followers' | 'followings',
  { onError }: { onError?: (error: unknown) => void } = {},
) {
  const queryClient = useQueryClient();
  const tabKey = followKeys.tab(tab);

  return useMutation({
    mutationFn: (userId: number) =>
      tab === 'followers' ? removeFollower(userId) : unfollow(userId),
    onMutate: async (userId) => {
      await queryClient.cancelQueries({ queryKey: tabKey });
      const previous = queryClient.getQueriesData<FollowListData>({ queryKey: tabKey });
      queryClient.setQueriesData<FollowListData>({ queryKey: tabKey }, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.filter((item) => item.userId !== userId),
              })),
            }
          : data,
      );
      return { previous };
    },
    onError: (error, _userId, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
      onError?.(error);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: followKeys.all });
      queryClient.invalidateQueries({ queryKey: meKeys.me() });
    },
  });
}
