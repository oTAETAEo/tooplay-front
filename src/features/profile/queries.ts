import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { followListKeys, followUser, unfollowUser } from '@/shared/api/follow';
import { meKeys } from '@/shared/api/me';
import { userKeys } from '@/shared/api/user';

import { getMyProfileGrid, getUserProfile, getUserProfileGrid } from './api';
import type { ProfileGridPage, RelationshipStatus, UserProfile } from './types';

export const profileKeys = {
  all: ['profile'] as const,
  grid: () => [...profileKeys.all, 'grid'] as const,
  /** 남의 머리. 팔로우 목록 화면과 같은 키다(shared/api/user) */
  user: (userId: number) => userKeys.profile(userId),
  userGrid: (userId: number) => [...profileKeys.user(userId), 'grid'] as const,
};

const nextGridCursor = (last: ProfileGridPage) =>
  last.hasNext && last.nextCursor ? last.nextCursor : undefined;

/** 내 프로필 격자. 끝은 hasNext로 판단한다. */
export function useMyProfileGrid() {
  return useInfiniteQuery({
    queryKey: profileKeys.grid(),
    queryFn: ({ pageParam }) => getMyProfileGrid(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextGridCursor,
  });
}

/** 남의 프로필 머리 */
export function useUserProfile(userId: number) {
  return useQuery({ queryKey: profileKeys.user(userId), queryFn: () => getUserProfile(userId) });
}

/** 남의 프로필 격자. 볼 수 없는 계정(canViewProfileContents가 false)이면 부르지 않는다. */
export function useUserProfileGrid(userId: number, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: profileKeys.userGrid(userId),
    queryFn: ({ pageParam }) => getUserProfileGrid(userId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextGridCursor,
    enabled,
  });
}

/** 팔로우 중인지. PENDING은 요청 API가 없어 쓰이지 않으니 팔로우하지 않은 것으로 본다 */
export function isFollowing(status: RelationshipStatus) {
  return status === 'FOLLOWING' || status === 'FRIEND';
}

/** 팔로우하거나 끊은 뒤의 관계. 친구는 끊으면 그쪽만 나를 팔로우하는 사이가 된다 */
function nextStatus(status: RelationshipStatus, follow: boolean): RelationshipStatus {
  if (follow) return status === 'FOLLOWER' ? 'FRIEND' : 'FOLLOWING';
  return status === 'FRIEND' ? 'FOLLOWER' : 'NONE';
}

/**
 * 남의 프로필의 팔로우 버튼. 누르면 버튼과 팔로워 수를 먼저 바꾸고, 실패하면 되돌린다.
 * 끝나면 머리를 서버 값으로 다시 받는다(공개 범위에 따라 격자를 볼 수 있게 될 수도 있다).
 */
export function useToggleUserFollow(
  userId: number,
  { onError }: { onError?: (error: unknown) => void } = {},
) {
  const queryClient = useQueryClient();
  const key = profileKeys.user(userId);
  return useMutation({
    mutationFn: (follow: boolean) => (follow ? followUser(userId) : unfollowUser(userId)),
    onMutate: async (follow) => {
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      const previous = queryClient.getQueryData<UserProfile>(key);
      if (previous) {
        queryClient.setQueryData<UserProfile>(key, {
          ...previous,
          relationshipStatus: nextStatus(previous.relationshipStatus, follow),
          followerCount: Math.max(0, previous.followerCount + (follow ? 1 : -1)),
        });
      }
      return { previous };
    },
    onError: (error, _follow, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      onError?.(error);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key });
      // 팔로우 목록에서 연 프로필이면 돌아갔을 때 목록과 내 숫자(팔로잉, 친구)가 맞게
      queryClient.invalidateQueries({ queryKey: meKeys.me() });
      queryClient.invalidateQueries({ queryKey: followListKeys.all });
    },
  });
}
