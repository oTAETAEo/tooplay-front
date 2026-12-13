import { api } from '@/shared/api/client';

import {
  deleteNotification,
  getNotifications,
  readAllNotifications,
  readNotification,
  registerPushToken,
} from './api';

jest.mock('@/shared/api/client', () => ({
  api: { get: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
const mockApi = jest.mocked(api);

const serverItem = {
  notificationId: 101,
  type: 'LIKE',
  messageText: '새 좋아요가 도착했어요.',
  targetUserUid: 1,
  senderUserUid: 2,
  senderUser: { uid: 2, profileImg: 'https://img/2.jpg', nickName: '러너' },
  dataUid: 555,
  thumbnailUrl: 'https://img/thumb.jpg',
  isRead: false,
  createdAt: '2026-12-12T10:00:00Z',
};

beforeEach(() => jest.clearAllMocks());

describe('알림 API', () => {
  test('목록은 v2 커서로 부르고, 거르기 값이 없으면 보내지 않는다', async () => {
    mockApi.get.mockResolvedValueOnce({ items: [serverItem], nextCursor: 'c2', hasNext: true });

    const page = await getNotifications({ cursor: 'c1' });

    expect(mockApi.get).toHaveBeenCalledWith('/api/v2/notification', {
      params: { cursor: 'c1', size: 20 },
    });
    expect(page).toEqual({
      items: [
        {
          id: 101,
          type: 'LIKE',
          messageText: '새 좋아요가 도착했어요.',
          sender: { userId: 2, profileImage: 'https://img/2.jpg', nickName: '러너' },
          dataUid: 555,
          thumbnailUrl: 'https://img/thumb.jpg',
          isRead: false,
          createdAt: '2026-12-12T10:00:00Z',
        },
      ],
      nextCursor: 'c2',
      hasNext: true,
    });
  });

  test('종류와 안 읽음으로 거를 수 있다', async () => {
    mockApi.get.mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });

    await getNotifications({ type: 'MY_ACTIVITY', unread: true, size: 20 });

    expect(mockApi.get).toHaveBeenCalledWith('/api/v2/notification', {
      params: { type: 'MY_ACTIVITY', unread: true, size: 20 },
    });
  });

  test('보낸 사람과 썸네일이 없으면 null로 둔다', async () => {
    mockApi.get.mockResolvedValueOnce({
      items: [{ ...serverItem, senderUser: null, thumbnailUrl: undefined }],
      nextCursor: null,
      hasNext: false,
    });

    const page = await getNotifications({});

    expect(page.items[0]).toMatchObject({ sender: null, thumbnailUrl: null });
  });

  test('모두 읽음, 하나 읽음, 하나 삭제', async () => {
    await readAllNotifications();
    await readNotification(7);
    await deleteNotification(7);

    expect(mockApi.patch).toHaveBeenCalledWith('/api/v2/notification/read-all');
    expect(mockApi.patch).toHaveBeenCalledWith('/api/v2/notification/7/read');
    expect(mockApi.delete).toHaveBeenCalledWith('/api/v1/notification/7');
  });

  test('푸시 토큰은 회원 정보에 등록한다(PATCH /api/v1/users/fcm-token)', async () => {
    await registerPushToken('fcm-token-1');

    expect(mockApi.patch).toHaveBeenCalledWith('/api/v1/users/fcm-token', {
      fcmToken: 'fcm-token-1',
    });
  });
});
