import { api } from '@/shared/api/client';

import { getHomeFeed, HOME_FEED_PAGE_SIZE } from './api';

jest.mock('@/shared/api/client', () => ({
  api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('홈 API', () => {
  test('피드는 v2 홈 API를 페이지 번호와 크기로 부른다', async () => {
    await getHomeFeed(2);

    expect(mockApi.get).toHaveBeenCalledWith('/api/v2/post/home', {
      params: { page: 2, size: HOME_FEED_PAGE_SIZE },
    });
    expect(HOME_FEED_PAGE_SIZE).toBe(20);
  });
});
