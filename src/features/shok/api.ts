import { api } from '@/shared/api/client';

import type { ShokFeedPage, ShokPost } from './types';

export const SHOK_FEED_PAGE_SIZE = 20;

/** 쇽 목록. 페이지 번호 방식이다. v2가 없어 v1을 쓴다. */
export function getShokFeed(page: number, size = SHOK_FEED_PAGE_SIZE) {
  return api.get<ShokFeedPage>('/api/v1/post/shok', { params: { page, size } });
}

/** 쇽 글 하나. 검색 격자에서 눌러 연 글을 쇽 화면으로 보여 줄 때 쓴다. */
export function getShokPost(postId: number) {
  return api.get<ShokPost>(`/api/v1/post/shok/${postId}`);
}

/** 조회 기록(글 상세와 같은 API지만 기능끼리 import하지 않는다). */
export function recordShokView(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/view`);
}

/** 좋아요. 성공하면 본문 없이 응답한다(홈과 같은 API지만 기능끼리 import하지 않는다). */
export function likePost(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/like`);
}

export function unlikePost(postId: number) {
  return api.delete<void>(`/api/v1/post/${postId}/like`);
}
