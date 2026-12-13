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
