import { api } from '@/shared/api/client';

import { FOLLOW_PAGE_SIZE, getFollowList, removeFollower, unfollow } from './api';
import { toFollowTab, type FollowUser } from './types';

jest.mock('@/shared/api/client', () => ({ api: { get: jest.fn(), delete: jest.fn() } }));
const mockApi = jest.mocked(api);

const user: FollowUser = {
  userId: 7,
  nickName: '민지',
  profileImage: null,
  statusMsg: null,
  followStatus: 'NONE',
};

beforeEach(() => jest.clearAllMocks());

describe('팔로우 목록 API', () => {
  test('getFollowList는 탭마다 경로와 목록 이름이 달라도 items로 맞춘다', async () => {
    mockApi.get
      .mockResolvedValueOnce({ followers: [user], nextCursor: 5, hasNext: true, size: 20 })
      .mockResolvedValueOnce({ followings: [user], nextCursor: null, hasNext: false, size: 20 })
      .mockResolvedValueOnce({ friends: [user], nextCursor: null, hasNext: false, size: 20 });

    await expect(getFollowList('me', 'followers', {})).resolves.toEqual({
      items: [user],
      nextCursor: 5,
      hasNext: true,
    });
    await expect(getFollowList('me', 'followings', {})).resolves.toEqual({
      items: [user],
      nextCursor: null,
      hasNext: false,
    });
    await expect(getFollowList('me', 'friends', {})).resolves.toEqual({
      items: [user],
      nextCursor: null,
      hasNext: false,
    });

    expect(mockApi.get.mock.calls.map(([path]) => path)).toEqual([
      '/api/v1/users/me/followers',
      '/api/v1/users/me/followings',
      '/api/v1/users/me/friends',
    ]);
    expect(FOLLOW_PAGE_SIZE).toBe(20);
  });

  test('검색어는 앞뒤 공백을 빼고, 비면 보내지 않는다', async () => {
    mockApi.get.mockResolvedValue({ followers: [], nextCursor: null, hasNext: false, size: 20 });

    await getFollowList('me', 'followers', { keyword: '  ab ', cursor: 5 });
    await getFollowList('me', 'followers', { keyword: '   ' });

    expect(mockApi.get).toHaveBeenNthCalledWith(1, '/api/v1/users/me/followers', {
      params: { keyword: 'ab', cursor: 5, size: 20 },
    });
    const secondParams = (mockApi.get.mock.calls[1][1] as { params: object }).params;
    expect(secondParams).not.toHaveProperty('keyword');
  });

  test('남의 목록은 /api/v1/users/{userId}/{탭}이고 members를 items로, 문자열 커서를 그대로 넘긴다', async () => {
    mockApi.get.mockResolvedValue({ members: [user], nextCursor: 'YWJj', hasNext: true });

    await expect(
      getFollowList(42, 'followings', { keyword: ' 민 ', cursor: 'eHl6' }),
    ).resolves.toEqual({
      items: [user],
      nextCursor: 'YWJj',
      hasNext: true,
    });
    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/users/42/followings', {
      params: { keyword: '민', cursor: 'eHl6', size: 20 },
    });
  });

  test('남의 목록에 members가 없으면 빈 목록', async () => {
    mockApi.get.mockResolvedValue({ nextCursor: null, hasNext: false });

    await expect(getFollowList(42, 'friends', {})).resolves.toEqual({
      items: [],
      nextCursor: null,
      hasNext: false,
    });
  });

  test('unfollow는 DELETE /api/v1/users/{id}/unfollow, removeFollower는 DELETE /api/v1/users/me/followers/{id}', async () => {
    await unfollow(7);
    await removeFollower(7);

    expect(mockApi.delete).toHaveBeenNthCalledWith(1, '/api/v1/users/7/unfollow');
    expect(mockApi.delete).toHaveBeenNthCalledWith(2, '/api/v1/users/me/followers/7');
  });
});

describe('toFollowTab', () => {
  test('아는 탭 이름은 그대로, 모르는 값은 팔로워 탭', () => {
    expect(toFollowTab('followings')).toBe('followings');
    expect(toFollowTab('friends')).toBe('friends');
    expect(toFollowTab('followers')).toBe('followers');
    expect(toFollowTab(undefined)).toBe('followers');
    expect(toFollowTab('x')).toBe('followers');
    expect(toFollowTab(['friends'])).toBe('followers');
  });
});
