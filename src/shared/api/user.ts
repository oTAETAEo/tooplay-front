import { api } from './client';
import type { MyProfile } from './me';

/**
 * 남의 프로필 머리(GET /api/v1/users/{userId}). 남의 프로필 화면과 그 회원의 팔로우 목록 화면이 함께 쓴다.
 * 두 기능이 같은 쿼리 키를 써서, 프로필에서 목록을 열면 제목과 숫자가 바로 보인다.
 */

/** 남의 프로필의 공개 범위 */
export type ProfileScope = 'PUBLIC' | 'FOLLOWER' | 'FRIEND' | 'PRIVATE';

/**
 * 나와 그 회원의 팔로우 관계. FOLLOWER는 그쪽만 나를 팔로우, FOLLOWING은 나만 그쪽을 팔로우, FRIEND는 서로 팔로우.
 * PENDING은 값 목록에만 있고 요청 API가 없어 쓰이지 않는다(오면 NONE처럼 보인다).
 */
export type RelationshipStatus = 'NONE' | 'FOLLOWER' | 'FOLLOWING' | 'PENDING' | 'FRIEND';

/** 숫자는 내 정보와 같고 관계와 공개 여부가 더 있다 */
export type UserProfile = MyProfile & {
  profileScope: ProfileScope;
  /** 내가 격자, 팔로워 목록 같은 프로필 아래 내용을 볼 수 있는지 */
  canViewProfileContents: boolean;
  relationshipStatus: RelationshipStatus;
};

export const userKeys = {
  profile: (userId: number) => ['user', userId] as const,
};

/** 차단했거나 탈퇴한 회원이면 에러가 온다. */
export function getUserProfile(userId: number) {
  return api.get<UserProfile>(`/api/v1/users/${userId}`);
}
