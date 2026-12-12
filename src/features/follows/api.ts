import { api } from '@/shared/api/client';

import type { FollowPage, FollowTab, FollowUser } from './types';

export const FOLLOW_PAGE_SIZE = 20;

/** 백엔드는 탭마다 목록 이름이 다르다(followers, followings, friends). 탭 이름과 같다 */
type FollowListResponse = { [K in FollowTab]?: FollowUser[] } & {
  nextCursor: number | null;
  hasNext: boolean;
};

/** 내 팔로워·팔로잉·친구 목록. 검색어는 닉네임 검색이고, 비어 있으면 보내지 않는다. */
export async function getFollowList(
  tab: FollowTab,
  { keyword, cursor }: { keyword?: string; cursor?: number },
): Promise<FollowPage> {
  const trimmed = keyword?.trim();
  const data = await api.get<FollowListResponse>(`/api/v1/users/me/${tab}`, {
    params: { ...(trimmed ? { keyword: trimmed } : {}), cursor, size: FOLLOW_PAGE_SIZE },
  });
  return { items: data[tab] ?? [], nextCursor: data.nextCursor, hasNext: data.hasNext };
}

/** 내가 팔로우하는 사람을 끊는다 */
export function unfollow(userId: number) {
  return api.delete<unknown>(`/api/v1/users/${userId}/unfollow`);
}

/**
 * 나를 팔로우하는 사람을 내 쪽에서 끊는다.
 * 백엔드에 요청해 추가된 API다(docs/superpowers/specs/2026-12-12-follow-lists-design.md).
 * 상대가 나를 언팔로우한 것과 같고, 내가 상대를 팔로우하는 관계는 남는다.
 */
export function removeFollower(userId: number) {
  return api.delete<unknown>(`/api/v1/users/me/followers/${userId}`);
}
