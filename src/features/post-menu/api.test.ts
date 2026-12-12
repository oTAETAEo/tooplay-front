import { api } from '@/shared/api/client';

import { archivePost, deletePost } from './api';

jest.mock('@/shared/api/client', () => ({
  api: { post: jest.fn(), delete: jest.fn() },
}));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('글 메뉴 API', () => {
  test('아카이브는 POST archive', async () => {
    await archivePost(5);
    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/post/5/archive');
  });

  test('삭제는 DELETE post', async () => {
    await deletePost(5);
    expect(mockApi.delete).toHaveBeenCalledWith('/api/v1/post/5');
  });
});
