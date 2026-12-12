import { api } from './client';
import { getUserProfile, userKeys } from './user';

jest.mock('./client', () => ({ api: { get: jest.fn() } }));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('남의 프로필 API', () => {
  test('머리는 /api/v1/users/{userId}', async () => {
    await getUserProfile(7);

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/users/7');
  });

  test('쿼리 키는 회원마다 따로다', () => {
    expect(userKeys.profile(7)).toEqual(['user', 7]);
    expect(userKeys.profile(8)).not.toEqual(userKeys.profile(7));
  });
});
