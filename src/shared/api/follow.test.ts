import { api } from './client';
import { followUser, subscribeFollowChanges, unfollowUser } from './follow';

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

  test('성공하면 구독한 곳에 회원 id와 팔로우 여부를 알린다', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeFollowChanges(listener);

    await followUser(7);
    expect(listener).toHaveBeenLastCalledWith(7, true);
    await unfollowUser(7);
    expect(listener).toHaveBeenLastCalledWith(7, false);

    unsubscribe();
    await followUser(8);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  test('실패하면 알리지 않고 에러를 그대로 던진다', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeFollowChanges(listener);
    mockApi.post.mockRejectedValueOnce(new Error('fail'));

    await expect(followUser(7)).rejects.toThrow('fail');
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});
