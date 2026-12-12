import { api } from './client';
import { followUser, unfollowUser } from './follow';

jest.mock('./client', () => ({ api: { post: jest.fn(), delete: jest.fn() } }));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('팔로우 API', () => {
  test('팔로우는 /follow에 POST, 취소는 /unfollow에 DELETE', async () => {
    await followUser(7);
    await unfollowUser(7);

    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/users/7/follow');
    expect(mockApi.delete).toHaveBeenCalledWith('/api/v1/users/7/unfollow');
  });
});
