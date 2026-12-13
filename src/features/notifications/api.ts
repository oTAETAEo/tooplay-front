import { api } from '@/shared/api/client';

import type { AppNotification, NotificationCursor, NotificationPage } from './types';

export const NOTIFICATION_PAGE_SIZE = 20;

/** GET /api/v2/notification 한 항목(백엔드에 요청한 v2 계약, ADR-0014) */
type ServerNotification = {
  notificationId: number;
  type: string;
  messageText?: string | null;
  senderUser?: { uid: number; profileImg?: string | null; nickName: string } | null;
  dataUid?: number | null;
  thumbnailUrl?: string | null;
  isRead: boolean;
  createdAt: string;
};

type ServerNotificationPage = {
  items: ServerNotification[];
  nextCursor: NotificationCursor | null;
  hasNext: boolean;
};

function toNotification(item: ServerNotification): AppNotification {
  return {
    id: item.notificationId,
    type: item.type,
    messageText: item.messageText ?? null,
    sender: item.senderUser
      ? {
          userId: item.senderUser.uid,
          profileImage: item.senderUser.profileImg ?? null,
          nickName: item.senderUser.nickName,
        }
      : null,
    dataUid: item.dataUid ?? null,
    thumbnailUrl: item.thumbnailUrl ?? null,
    isRead: item.isRead,
    createdAt: item.createdAt,
  };
}

type NotificationQuery = {
  cursor?: NotificationCursor;
  /** 한 종류만(운동 완료 시트는 MY_ACTIVITY) */
  type?: string;
  /** true면 안 읽은 것만 */
  unread?: boolean;
  size?: number;
};

/**
 * 알림 목록. 최신순이고, 조회해도 읽음으로 바뀌지 않는다(읽음은 readAll, readNotification).
 * 비어 있는 거르기 값은 보내지 않는다.
 */
export async function getNotifications({
  cursor,
  type,
  unread,
  size = NOTIFICATION_PAGE_SIZE,
}: NotificationQuery): Promise<NotificationPage> {
  const data = await api.get<ServerNotificationPage>('/api/v2/notification', {
    params: {
      ...(cursor != null ? { cursor } : {}),
      ...(type ? { type } : {}),
      ...(unread ? { unread: true } : {}),
      size,
    },
  });
  return {
    items: data.items.map(toNotification),
    nextCursor: data.nextCursor,
    hasNext: data.hasNext,
  };
}

/** 내 알림을 모두 읽음으로(알림 화면을 열 때) */
export async function readAllNotifications() {
  await api.patch<unknown>('/api/v2/notification/read-all');
}

/** 알림 하나를 읽음으로(운동 완료 시트를 띄운 뒤) */
export async function readNotification(id: number) {
  await api.patch<unknown>(`/api/v2/notification/${id}/read`);
}

/** 알림 하나를 지운다. v1이고 204 빈 본문이다 */
export async function deleteNotification(id: number) {
  await api.delete<unknown>(`/api/v1/notification/${id}`);
}

/**
 * 이 기기의 푸시(FCM) 토큰을 내 회원 정보에 등록한다(ADR-0015). 로그인할 때마다, 토큰이 바뀔 때마다 보낸다.
 * 서버는 같은 토큰을 가진 다른 회원에게서 토큰을 지우고, 로그아웃(앱 헤더)하면 이 회원의 토큰을 지운다.
 */
export async function registerPushToken(fcmToken: string) {
  await api.patch<unknown>('/api/v1/users/fcm-token', { fcmToken });
}
