import { api } from '@/shared/api/client';

import { getPostDetail, likePost, recordPostView, unlikePost } from './api';

jest.mock('@/shared/api/client', () => ({
  api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('글 상세 API', () => {
  test('상세는 GET detail', async () => {
    await getPostDetail(3);
    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/3/detail');
  });

  test('조회수는 POST view', async () => {
    await recordPostView(3);
    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/post/3/view');
  });

  test('좋아요와 취소는 같은 경로에 POST, DELETE', async () => {
    await likePost(3);
    await unlikePost(3);
    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/post/3/like');
    expect(mockApi.delete).toHaveBeenCalledWith('/api/v1/post/3/like');
  });
});
