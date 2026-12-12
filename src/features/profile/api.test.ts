import { api } from '@/shared/api/client';

import { getMyProfileGrid, PROFILE_GRID_PAGE_SIZE } from './api';

jest.mock('@/shared/api/client', () => ({ api: { get: jest.fn() } }));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('프로필 API', () => {
  test('격자는 v2 갤러리를 부르고, 첫 페이지는 커서 없이, 다음 페이지는 받은 커서를 그대로 넘긴다', async () => {
    await getMyProfileGrid();
    await getMyProfileGrid('abc');

    expect(mockApi.get).toHaveBeenNthCalledWith(1, '/api/v2/users/me/profile/gallery', {
      params: { size: PROFILE_GRID_PAGE_SIZE },
    });
    expect(mockApi.get).toHaveBeenNthCalledWith(2, '/api/v2/users/me/profile/gallery', {
      params: { cursor: 'abc', size: PROFILE_GRID_PAGE_SIZE },
    });
    expect(PROFILE_GRID_PAGE_SIZE).toBe(30);
  });
});
