import { api } from './client';

/** 회원 팔로우. 쇽의 팔로우 버튼과 프로필의 팔로우 버튼이 함께 쓴다. 백엔드는 팔로우한 사람의 id를 돌려준다. */
export function followUser(userId: number) {
  return api.post<{ targetUserId: number }>(`/api/v1/users/${userId}/follow`);
}

export function unfollowUser(userId: number) {
  return api.delete<{ targetUserId: number }>(`/api/v1/users/${userId}/unfollow`);
}

/**
 * 팔로우 목록(features/follows) 쿼리 키의 뿌리. 프로필에서 팔로우를 바꾸면 이 키로 목록을 다시 받게 한다.
 * 목록에서 연 프로필이면 돌아갔을 때 목록이 맞는다(기능끼리는 서로의 쿼리 키를 import하지 못한다).
 */
export const followListKeys = {
  all: ['follows'] as const,
};
