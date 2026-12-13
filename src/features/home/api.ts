import { api } from '@/shared/api/client';

import type { HomeFeedPage } from './types';

export const HOME_FEED_PAGE_SIZE = 20;

/** 홈 피드. 페이지 번호 방식이고 v2를 쓴다(ADR-0003). */
export function getHomeFeed(page: number, size = HOME_FEED_PAGE_SIZE) {
  return api.get<HomeFeedPage>('/api/v2/post/home', { params: { page, size } });
}
