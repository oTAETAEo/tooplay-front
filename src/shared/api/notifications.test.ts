import { api } from './client';
import { getHasUnreadNotifications, notificationKeys } from './notifications';

jest.mock('./client', () => ({ api: { get: jest.fn() } }));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('알림 공통 API', () => {
  test('안 읽은 알림이 있는지 v2 check로 묻고 hasUnread를 돌려준다', async () => {
    mockApi.get.mockResolvedValueOnce({ hasUnread: true });

    await expect(getHasUnreadNotifications()).resolves.toBe(true);
    expect(mockApi.get).toHaveBeenCalledWith('/api/v2/notification/check');
  });

  test('키는 모두 notifications로 시작해 한 번에 무효화할 수 있다', () => {
    expect(notificationKeys.hasUnread().slice(0, 1)).toEqual(notificationKeys.all);
  });
});
