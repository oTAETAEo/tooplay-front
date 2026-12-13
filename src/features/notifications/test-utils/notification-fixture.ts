import type { AppNotification, NotificationPage } from '../types';

/** 테스트용 알림. 기본은 '러너'가 누른 좋아요(글 555) */
export function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 1,
    type: 'LIKE',
    messageText: '새 좋아요가 도착했어요.',
    sender: { userId: 2, profileImage: null, nickName: '러너' },
    dataUid: 555,
    thumbnailUrl: null,
    isRead: true,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

export function makeNotificationPage(
  items: AppNotification[],
  { nextCursor = null, hasNext = false }: Partial<NotificationPage> = {},
): NotificationPage {
  return { items, nextCursor, hasNext };
}
