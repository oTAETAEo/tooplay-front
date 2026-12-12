import { api } from './client';

/** 회원 팔로우. 쇽의 팔로우 버튼과 프로필의 팔로우 버튼이 함께 쓴다. 백엔드는 팔로우한 사람의 id를 돌려준다. */
export function followUser(userId: number) {
  return api.post<{ targetUserId: number }>(`/api/v1/users/${userId}/follow`);
}

export function unfollowUser(userId: number) {
  return api.delete<{ targetUserId: number }>(`/api/v1/users/${userId}/unfollow`);
}
