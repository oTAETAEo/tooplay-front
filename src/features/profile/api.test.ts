import { api } from '@/shared/api/client';

import {
  getMyProfileGrid,
  getMyProfileShokGrid,
  getUserProfile,
  getUserProfileGrid,
  getUserProfileShokGrid,
  PROFILE_GRID_PAGE_SIZE,
} from './api';
import type { ProfileGridItem } from './types';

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

  test('남의 프로필 머리는 /api/v1/users/{userId}', async () => {
    await getUserProfile(7);

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/users/7');
  });

  test('남의 격자는 내 격자와 같은 모양의 v2 경로를 같은 커서 방식으로 부른다', async () => {
    await getUserProfileGrid(7);
    await getUserProfileGrid(7, 'abc');

    expect(mockApi.get).toHaveBeenNthCalledWith(1, '/api/v2/users/7/profile/gallery', {
      params: { size: PROFILE_GRID_PAGE_SIZE },
    });
    expect(mockApi.get).toHaveBeenNthCalledWith(2, '/api/v2/users/7/profile/gallery', {
      params: { cursor: 'abc', size: PROFILE_GRID_PAGE_SIZE },
    });
  });

  const item = (postId: number, isShok: boolean): ProfileGridItem => ({
    postId,
    title: null,
    thumbnail: null,
    contentType: 'VIDEO',
    mediaCount: 1,
    isShok,
  });

  test('내 쇽 격자는 같은 v2 갤러리에 type=SHOK을 붙여 같은 커서 방식으로 부른다', async () => {
    mockApi.get.mockResolvedValue({ items: [], nextCursor: null, hasNext: false });
    await getMyProfileShokGrid();
    await getMyProfileShokGrid('abc');

    expect(mockApi.get).toHaveBeenNthCalledWith(1, '/api/v2/users/me/profile/gallery', {
      params: { type: 'SHOK', size: PROFILE_GRID_PAGE_SIZE },
    });
    expect(mockApi.get).toHaveBeenNthCalledWith(2, '/api/v2/users/me/profile/gallery', {
      params: { type: 'SHOK', cursor: 'abc', size: PROFILE_GRID_PAGE_SIZE },
    });
  });

  test('남의 쇽 격자도 같은 v2 경로에 type=SHOK을 붙인다', async () => {
    mockApi.get.mockResolvedValue({ items: [], nextCursor: null, hasNext: false });
    await getUserProfileShokGrid(7, 'abc');

    expect(mockApi.get).toHaveBeenCalledWith('/api/v2/users/7/profile/gallery', {
      params: { type: 'SHOK', cursor: 'abc', size: PROFILE_GRID_PAGE_SIZE },
    });
  });

  test.each([
    ['내', () => getMyProfileShokGrid()],
    ['남의', () => getUserProfileShokGrid(7)],
  ])(
    '%s 쇽 격자는 서버가 type을 모르고 모든 글을 줘도 쇽 글만 남기고 커서는 그대로 둔다',
    async (_label, load) => {
      mockApi.get.mockResolvedValue({
        items: [item(1, true), item(2, false), item(3, true)],
        nextCursor: 'next',
        hasNext: true,
      });

      await expect(load()).resolves.toEqual({
        items: [item(1, true), item(3, true)],
        nextCursor: 'next',
        hasNext: true,
      });
    },
  );
});
