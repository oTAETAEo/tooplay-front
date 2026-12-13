import { api } from '@/shared/api/client';

import { getPostDetail } from './api';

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
});
