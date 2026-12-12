import { api } from '@/shared/api/client';

import {
  addRecentSearch,
  clearRecentSearches,
  deleteRecentSearch,
  getRecentSearches,
  searchUsers,
} from './api';

jest.mock('@/shared/api/client', () => ({
  api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('검색 API', () => {
  test('searchUsers는 검색어를 다듬고 size 20, 숫자 커서를 보낸다', async () => {
    mockApi.get.mockResolvedValue({ users: [], nextCursor: null, hasNext: false });
    await searchUsers('  민지 ', 30);
    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/users/search', {
      params: { keyword: '민지', cursor: 30, size: 20 },
    });
  });

  test('getRecentSearches는 기본 size 10, 커서를 그대로 넘긴다', async () => {
    mockApi.get.mockResolvedValue({ items: [], nextCursor: null, hasNext: false });
    await getRecentSearches();
    expect(mockApi.get).toHaveBeenLastCalledWith('/api/v1/search/recent', {
      params: { cursor: undefined, size: 10 },
    });
    await getRecentSearches('abc==', 20);
    expect(mockApi.get).toHaveBeenLastCalledWith('/api/v1/search/recent', {
      params: { cursor: 'abc==', size: 20 },
    });
  });

  test('addRecentSearch는 본문을 POST한다', async () => {
    await addRecentSearch({ type: 'USER', userId: 7 });
    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/search/recent', {
      type: 'USER',
      userId: 7,
    });
  });

  test('deleteRecentSearch와 clearRecentSearches는 경로로 지운다', async () => {
    await deleteRecentSearch(5);
    expect(mockApi.delete).toHaveBeenLastCalledWith('/api/v1/search/recent/5');
    await clearRecentSearches();
    expect(mockApi.delete).toHaveBeenLastCalledWith('/api/v1/search/recent');
  });
});
