import { parseServerDate } from '@/shared/lib/date';

import type { AppNotification } from './types';

/** 화면에서 알림을 그리는 갈래. 종류 표시와 사진 자리가 이것으로 정해진다(ADR-0014 결정 4) */
export type NotificationKind =
  'like' | 'comment' | 'follow' | 'followerActivity' | 'postPublished' | 'myActivity' | 'system';

/** 줄을 눌렀을 때 갈 곳. null이면 누르지 않는다 */
export type NotificationTarget =
  | { screen: 'post'; postId: number }
  | { screen: 'comments'; postId: number }
  | { screen: 'profile'; userId: number }
  | null;

/** notifications.json의 message 아래 문구 이름 */
type MessageName =
  | 'like'
  | 'likeNoName'
  | 'comment'
  | 'commentNoName'
  | 'follow'
  | 'followNoName'
  | 'followerActivity'
  | 'followerActivityNoName'
  | 'postPublished'
  | 'postPublishedNoName'
  | 'myActivity'
  | 'backfillStarted'
  | 'backfillCompleted'
  | 'unknown';

export type NotificationMessageKey = `notifications.message.${MessageName}`;

export type NotificationView = {
  kind: NotificationKind;
  /** notifications.json의 문구 키. 이름이 있는 키는 {{name}}을 넣는다 */
  messageKey: NotificationMessageKey;
  name: string | null;
  /** 서버 문구를 그대로 보일 때(SYSTEM_ALERT). 있으면 messageKey 대신 쓴다 */
  serverMessage: string | null;
  avatarUri: string | null;
  target: NotificationTarget;
  thumbnailUri: string | null;
};

/** 보낸 사람이 있는 종류: 서버 종류 → [갈래, 문구 키 이름, 갈 곳] */
type SenderMessage = 'like' | 'comment' | 'follow' | 'followerActivity' | 'postPublished';

// 서버 종류 문자열로 찾으므로 Map에 둔다. 일반 객체는 'constructor' 같은 이름에 기본 속성을 돌려준다
const SENDER_KINDS = new Map<
  string,
  [NotificationKind, SenderMessage, 'post' | 'comments' | 'profile']
>([
  ['LIKE', ['like', 'like', 'post']],
  ['COMMENT', ['comment', 'comment', 'comments']],
  ['FOLLOW', ['follow', 'follow', 'profile']],
  ['FOLLOWER_ACTIVITY', ['followerActivity', 'followerActivity', 'post']],
  ['POST_PUBLISHED', ['postPublished', 'postPublished', 'post']],
]);

const SYSTEM_KEYS = new Map<string, MessageName>([
  ['TERRA_BACKFILL_STARTED', 'backfillStarted'],
  ['TERRA_BACKFILL_COMPLETED', 'backfillCompleted'],
]);

function postTarget(screen: 'post' | 'comments', postId: number | null): NotificationTarget {
  return postId == null ? null : { screen, postId };
}

/** 서버 알림을 화면에 그릴 값으로 바꾼다. 모르는 종류도 깨지지 않게 system으로 보인다 */
export function toNotificationView(item: AppNotification): NotificationView {
  const base = {
    name: null,
    serverMessage: null,
    avatarUri: null,
    target: null,
    thumbnailUri: null,
  } satisfies Partial<NotificationView>;

  const senderKind = SENDER_KINDS.get(item.type);
  if (senderKind) {
    const [kind, key, screen] = senderKind;
    const sender = item.sender;
    const target =
      screen === 'profile'
        ? sender
          ? ({ screen: 'profile', userId: sender.userId } as const)
          : null
        : postTarget(screen, item.dataUid);
    return {
      ...base,
      kind,
      messageKey: sender ? `notifications.message.${key}` : `notifications.message.${key}NoName`,
      name: sender?.nickName ?? null,
      avatarUri: sender?.profileImage ?? null,
      target,
      thumbnailUri: screen === 'profile' ? null : item.thumbnailUrl,
    };
  }

  if (item.type === 'MY_ACTIVITY') {
    return {
      ...base,
      kind: 'myActivity',
      messageKey: 'notifications.message.myActivity',
      target: postTarget('post', item.dataUid),
      thumbnailUri: item.thumbnailUrl,
    };
  }

  const systemKey = SYSTEM_KEYS.get(item.type);
  return {
    ...base,
    kind: 'system',
    messageKey: `notifications.message.${systemKey ?? 'unknown'}`,
    serverMessage: item.type === 'SYSTEM_ALERT' ? item.messageText : null,
  };
}

/** 인스타그램 알림 화면의 구역 */
export type NotificationSectionKey = 'today' | 'thisWeek' | 'thisMonth' | 'earlier';

export type NotificationSection = { key: NotificationSectionKey; data: AppNotification[] };

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 받은 순서(최신순)를 지키며 구역으로 나눈다. 기기 시간대의 오늘 0시 이후는 오늘,
 * 그 전 7일 안은 이번 주, 30일 안은 이번 달, 나머지는 이전 활동이다. 빈 구역은 뺀다.
 */
export function groupNotifications(
  items: readonly AppNotification[],
  now: Date,
): NotificationSection[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sectionOf = (createdAt: string): NotificationSectionKey => {
    const time = parseServerDate(createdAt).getTime();
    if (time >= startOfToday) return 'today';
    if (time >= startOfToday - 7 * DAY_MS) return 'thisWeek';
    if (time >= startOfToday - 30 * DAY_MS) return 'thisMonth';
    return 'earlier';
  };

  const order: NotificationSectionKey[] = ['today', 'thisWeek', 'thisMonth', 'earlier'];
  const buckets = new Map<NotificationSectionKey, AppNotification[]>();
  for (const item of items) {
    const key = sectionOf(item.createdAt);
    buckets.set(key, [...(buckets.get(key) ?? []), item]);
  }
  return order.flatMap((key) => {
    const data = buckets.get(key);
    return data ? [{ key, data }] : [];
  });
}
