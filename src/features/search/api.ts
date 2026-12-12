import { api } from '@/shared/api/client';

import type { NewRecentSearch, RecentSearchPage, UserSearchPage } from './types';

export const USER_SEARCH_PAGE_SIZE = 20;

/** 닉네임으로 사람을 찾는다. 검색어 앞뒤 공백은 지운다. */
export function searchUsers(keyword: string, cursor?: number): Promise<UserSearchPage> {
  return api.get<UserSearchPage>('/api/v1/users/search', {
    params: { keyword: keyword.trim(), cursor, size: USER_SEARCH_PAGE_SIZE },
  });
}

/** 최근 검색 목록. 서버에는 아직 없는 API라 계약대로만 부른다. */
export function getRecentSearches(cursor?: string, size = 10): Promise<RecentSearchPage> {
  return api.get<RecentSearchPage>('/api/v1/search/recent', { params: { cursor, size } });
}

export function addRecentSearch(body: NewRecentSearch) {
  return api.post<unknown>('/api/v1/search/recent', body);
}

export function deleteRecentSearch(recentId: number) {
  return api.delete<unknown>(`/api/v1/search/recent/${recentId}`);
}

export function clearRecentSearches() {
  return api.delete<unknown>('/api/v1/search/recent');
}
