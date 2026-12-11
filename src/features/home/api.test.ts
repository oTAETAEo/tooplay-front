import { api } from '@/shared/api/client';

import { getHomeFeed, getMyProfile, HOME_FEED_PAGE_SIZE, likePost, unlikePost } from './api';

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

  test('좋아요와 취소는 같은 경로에 POST, DELETE', async () => {
    await likePost(5);
    await unlikePost(5);

    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/post/5/like');
    expect(mockApi.delete).toHaveBeenCalledWith('/api/v1/post/5/like');
  });

  test('내 정보는 /api/v1/users/me', async () => {
    await getMyProfile();

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/users/me');
  });
});
