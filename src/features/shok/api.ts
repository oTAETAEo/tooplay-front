import { api } from '@/shared/api/client';

import type { ShokFeedPage } from './types';

export const SHOK_FEED_PAGE_SIZE = 20;

/** 쇽 목록. 페이지 번호 방식이다. v2가 없어 v1을 쓴다. */
export function getShokFeed(page: number, size = SHOK_FEED_PAGE_SIZE) {
  return api.get<ShokFeedPage>('/api/v1/post/shok', { params: { page, size } });
}

/** 좋아요. 성공하면 본문 없이 응답한다(홈과 같은 API지만 기능끼리 import하지 않는다). */
export function likePost(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/like`);
}

export function unlikePost(postId: number) {
  return api.delete<void>(`/api/v1/post/${postId}/like`);
}

/** 작성자 팔로우. 백엔드는 팔로우한 사람의 id를 돌려준다. */
export function followUser(userId: number) {
  return api.post<{ targetUserId: number }>(`/api/v1/users/${userId}/follow`);
}

export function unfollowUser(userId: number) {
  return api.delete<{ targetUserId: number }>(`/api/v1/users/${userId}/unfollow`);
}
