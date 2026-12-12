import { api } from '@/shared/api/client';
import { unfollowUser } from '@/shared/api/follow';

import type { FollowCursor, FollowOwner, FollowPage, FollowTab, FollowUser } from './types';

export const FOLLOW_PAGE_SIZE = 20;

/**
 * 내 목록은 탭마다 목록 이름이 탭 이름(followers, followings, friends)이고 커서가 숫자다.
 * 남의 목록은 목록 이름이 members이고 커서가 Base64 문자열이다.
 */
type FollowListResponse = { [K in FollowTab | 'members']?: FollowUser[] } & {
  nextCursor: FollowCursor | null;
  hasNext: boolean;
};

/**
 * 팔로워·팔로잉·친구 목록. 내 목록(owner 'me')이든 남의 목록이든 같은 모양으로 맞춘다.
 * 검색어는 닉네임 검색이고, 비어 있으면 보내지 않는다.
 * 남의 목록은 볼 수 없는 계정이면 403(MEMBER_005)이 온다.
 */
export async function getFollowList(
  owner: FollowOwner,
  tab: FollowTab,
  { keyword, cursor }: { keyword?: string; cursor?: FollowCursor },
): Promise<FollowPage> {
  const trimmed = keyword?.trim();
  const data = await api.get<FollowListResponse>(`/api/v1/users/${owner}/${tab}`, {
    params: { ...(trimmed ? { keyword: trimmed } : {}), cursor, size: FOLLOW_PAGE_SIZE },
  });
  const items = (owner === 'me' ? data[tab] : data.members) ?? [];
  return { items, nextCursor: data.nextCursor, hasNext: data.hasNext };
}

/** 내가 팔로우하는 사람을 끊는다. 공용 함수를 써야 쇽 같은 다른 화면의 팔로우 버튼도 따라간다 */
export function unfollow(userId: number) {
  return unfollowUser(userId);
}

/**
 * 나를 팔로우하는 사람을 내 쪽에서 끊는다.
 * 백엔드에 요청해 추가된 API다(docs/superpowers/specs/2026-12-12-follow-lists-design.md).
 * 상대가 나를 언팔로우한 것과 같고, 내가 상대를 팔로우하는 관계는 남는다.
 */
export function removeFollower(userId: number) {
  return api.delete<unknown>(`/api/v1/users/me/followers/${userId}`);
}
