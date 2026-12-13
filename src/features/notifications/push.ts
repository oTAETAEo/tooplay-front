import { toNotificationView, type NotificationTarget } from './presentation';

/**
 * 푸시(FCM)의 data. 서버(FcmPushNotificationAdapter)가 type, targetUserUid, notificationId,
 * senderUserUid(있을 때), dataUid(있을 때)를 모두 문자열로 넣는다(ADR-0015).
 */
export type PushData = Readonly<Record<string, string | object | undefined>> | undefined;

export type PushOpen = {
  notificationId: number | null;
  type: string;
  /** 알림 화면에서 그 줄을 눌렀을 때와 같은 곳. null이면 갈 곳이 없다 */
  target: NotificationTarget;
};

/** 양의 정수 문자열만 id로 본다 */
function readId(value: string | object | undefined) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return id > 0 ? id : null;
}

/**
 * 누른 푸시의 data를 읽는다. 갈 곳은 알림 화면과 같게 presentation.ts의 표로 정한다
 * (보낸 사람 닉네임과 썸네일은 푸시에 없으니 비워 둔다).
 */
export function readPush(data: PushData): PushOpen {
  const type = typeof data?.type === 'string' ? data.type : 'UNKNOWN';
  const notificationId = readId(data?.notificationId);
  const senderId = readId(data?.senderUserUid);
  const { target } = toNotificationView({
    id: notificationId ?? 0,
    type,
    messageText: null,
    sender: senderId ? { userId: senderId, nickName: '', profileImage: null } : null,
    dataUid: readId(data?.dataUid),
    thumbnailUrl: null,
    isRead: false,
    createdAt: '',
  });
  return { notificationId, type, target };
}
