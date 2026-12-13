import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';

import { followListKeys, followUser, unfollowUser } from '@/shared/api/follow';
import { meKeys } from '@/shared/api/me';
import { subscribePostEdits } from '@/shared/api/post-edit-events';
import { subscribePostRemovals } from '@/shared/api/post-removal';
import { userKeys } from '@/shared/api/user';

import {
  getMyProfileGrid,
  getMyProfileShokGrid,
  getUserProfile,
  getUserProfileGrid,
  getUserProfileShokGrid,
} from './api';
import type { ProfileGridPage, ProfileGridTab, RelationshipStatus, UserProfile } from './types';

export const profileKeys = {
  all: ['profile'] as const,
  /** 내 전체·쇽 격자를 한 번에 가리킨다(다시 받기, 지운 글 빼기) */
  grids: () => [...profileKeys.all, 'grid'] as const,
  grid: (tab: ProfileGridTab) => [...profileKeys.grids(), tab] as const,
  /** 남의 머리. 팔로우 목록 화면과 같은 키다(shared/api/user) */
  user: (userId: number) => userKeys.profile(userId),
  userGrids: (userId: number) => [...profileKeys.user(userId), 'grid'] as const,
  userGrid: (userId: number, tab: ProfileGridTab) =>
    [...profileKeys.userGrids(userId), tab] as const,
};

const nextGridCursor = (last: ProfileGridPage) =>
  last.hasNext && last.nextCursor ? last.nextCursor : undefined;

/** 내 프로필 전체 탭 격자. 끝은 hasNext로 판단한다. */
export function useMyProfileGrid() {
  return useInfiniteQuery({
    queryKey: profileKeys.grid('all'),
    queryFn: ({ pageParam }) => getMyProfileGrid(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextGridCursor,
  });
}

/** 내 프로필 쇽 탭 격자. enabled가 false면 받지 않는다(내 프로필 화면은 늘 받는다). */
export function useMyProfileShokGrid(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: profileKeys.grid('shok'),
    queryFn: ({ pageParam }) => getMyProfileShokGrid(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextGridCursor,
    enabled,
  });
}

/** 남의 프로필 머리 */
export function useUserProfile(userId: number) {
  return useQuery({ queryKey: profileKeys.user(userId), queryFn: () => getUserProfile(userId) });
}

/** 남의 프로필 전체 탭 격자. 볼 수 없는 계정(canViewProfileContents가 false)이면 부르지 않는다. */
export function useUserProfileGrid(userId: number, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: profileKeys.userGrid(userId, 'all'),
    queryFn: ({ pageParam }) => getUserProfileGrid(userId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextGridCursor,
    enabled,
  });
}

/** 남의 프로필 쇽 탭 격자. 볼 수 있을 때만 부른다(쇽 글이 있어야 탭을 보이니 프로필을 열면 바로 받는다). */
export function useUserProfileShokGrid(userId: number, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: profileKeys.userGrid(userId, 'shok'),
    queryFn: ({ pageParam }) => getUserProfileShokGrid(userId, pageParam),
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

/**
 * 앱 시작 때 한 번 불러, 아카이브하거나 지운 글을 내 프로필 전체·쇽 격자에서 뺀다.
 * 머리의 글 수도 바뀌니 내 정보를 다시 받게 한다.
 */
export function connectProfileToPostRemovals(queryClient: QueryClient): () => void {
  return subscribePostRemovals((postId) => {
    queryClient.setQueriesData<InfiniteData<ProfileGridPage, string | undefined>>(
      { queryKey: profileKeys.grids() },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter((item) => item.postId !== postId),
          })),
        },
    );
    queryClient.invalidateQueries({ queryKey: meKeys.me() });
  });
}

/** 앱 시작 때 한 번 불러, 고친 글의 썸네일·쇽 여부가 맞게 내 전체·쇽 격자를 다시 받는다 */
export function connectProfileToPostEdits(queryClient: QueryClient): () => void {
  return subscribePostEdits(() => {
    queryClient.invalidateQueries({ queryKey: profileKeys.grids() });
  });
}
