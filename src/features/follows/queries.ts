import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseQueryResult,
} from '@tanstack/react-query';

import { followListKeys } from '@/shared/api/follow';
import { getMyProfile, meKeys, type MyProfile } from '@/shared/api/me';
import { getUserProfile, userKeys } from '@/shared/api/user';

import { getFollowList, removeFollower, unfollow } from './api';
import type { FollowCursor, FollowOwner, FollowPage, FollowTab } from './types';

type FollowListData = InfiniteData<FollowPage, FollowCursor | undefined>;

export const followKeys = {
  all: followListKeys.all,
  tab: (owner: FollowOwner, tab: FollowTab) => [...followKeys.all, owner, tab] as const,
  list: (owner: FollowOwner, tab: FollowTab, keyword: string) =>
    [...followKeys.tab(owner, tab), keyword] as const,
};

/**
 * 목록 주인의 제목(닉네임)과 숫자. 내 목록이면 내 정보, 남의 목록이면 그 회원의 머리다.
 * 프로필 화면과 같은 키라 프로필에서 열면 바로 보인다.
 */
export function useFollowOwner(owner: FollowOwner): UseQueryResult<MyProfile> {
  return useQuery<MyProfile>(
    owner === 'me'
      ? { queryKey: meKeys.me(), queryFn: getMyProfile }
      : { queryKey: userKeys.profile(owner), queryFn: () => getUserProfile(owner) },
  );
}

/** 탭 하나의 목록. 검색어마다 따로 캐시하고, 끝은 hasNext로 판단한다. */
export function useFollowList(owner: FollowOwner, tab: FollowTab, keyword: string) {
  return useInfiniteQuery({
    queryKey: followKeys.list(owner, tab, keyword),
    queryFn: ({ pageParam }) => getFollowList(owner, tab, { keyword, cursor: pageParam }),
    initialPageParam: undefined as FollowCursor | undefined,
    getNextPageParam: (last) =>
      last.hasNext && last.nextCursor != null ? last.nextCursor : undefined,
    // 검색어를 바꾸는 동안 목록이 로딩 화면으로 깜빡이지 않게 앞 결과를 보여 둔다
    placeholderData: keepPreviousData,
  });
}

/**
 * 내 목록에서만 쓴다. 팔로워 탭은 나를 팔로우하는 사람을 지우고(removeFollower), 팔로잉 탭은 언팔로우한다.
 * 그 줄을 그 탭의 모든 검색어 목록에서 먼저 빼고, 실패하면 되돌린다.
 * 끝나면 세 탭 목록, 내 프로필 숫자, 그 사람의 프로필 머리를 다시 받는다(맞팔이었다면 친구 목록도 바뀐다).
 */
export function useRemoveFollow(
  tab: 'followers' | 'followings',
  { onError }: { onError?: (error: unknown) => void } = {},
) {
  const queryClient = useQueryClient();
  const tabKey = followKeys.tab('me', tab);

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
    onSettled: (_data, _error, userId) => {
      queryClient.invalidateQueries({ queryKey: followKeys.all });
      queryClient.invalidateQueries({ queryKey: meKeys.me() });
      // 그 사람의 프로필이 아래에 쌓여 있으면 돌아갔을 때 팔로우 버튼과 팔로워 수가 맞게
      queryClient.invalidateQueries({ queryKey: userKeys.profile(userId) });
    },
  });
}
