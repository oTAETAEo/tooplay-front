import { api } from '@/shared/api/client';

import { getShokFeed, getShokPost, SHOK_FEED_PAGE_SIZE } from './api';

jest.mock('@/shared/api/client', () => ({
  api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('쇽 API', () => {
  test('쇽 목록은 v1 쇽 API를 페이지 번호와 크기로 부른다', async () => {
    await getShokFeed(3);

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/shok', {
      params: { page: 3, size: SHOK_FEED_PAGE_SIZE },
    });
    expect(SHOK_FEED_PAGE_SIZE).toBe(20);
  });

  test('쇽 단건은 글 번호로 부른다', async () => {
    await getShokPost(9);

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/shok/9');
  });
});
