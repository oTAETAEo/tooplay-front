import { groupNotifications, toNotificationView } from './presentation';
import type { AppNotification } from './types';

function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 1,
    type: 'LIKE',
    messageText: '새 좋아요가 도착했어요.',
    sender: { userId: 2, profileImage: 'https://img/2.jpg', nickName: '러너' },
    dataUid: 555,
    thumbnailUrl: 'https://img/thumb.jpg',
    isRead: true,
    createdAt: '2026-12-13T00:00:00Z',
    ...overrides,
  };
}

describe('toNotificationView', () => {
  test.each([
    ['LIKE', 'like', { screen: 'post', postId: 555 }],
    ['COMMENT', 'comment', { screen: 'comments', postId: 555 }],
    ['FOLLOW', 'follow', { screen: 'profile', userId: 2 }],
    ['FOLLOWER_ACTIVITY', 'followerActivity', { screen: 'post', postId: 555 }],
    ['POST_PUBLISHED', 'postPublished', { screen: 'post', postId: 555 }],
    ['MY_ACTIVITY', 'myActivity', { screen: 'post', postId: 555 }],
  ])('%s는 %s이고 누르면 %o로 간다', (type, kind, target) => {
    const view = toNotificationView(makeNotification({ type }));
    expect(view.kind).toBe(kind);
    expect(view.target).toEqual(target);
  });

  test('보낸 사람이 있으면 이름이 든 문구 키와 사진을 쓴다', () => {
    const view = toNotificationView(makeNotification());
    expect(view).toMatchObject({
      messageKey: 'notifications.message.like',
      name: '러너',
      avatarUri: 'https://img/2.jpg',
      thumbnailUri: 'https://img/thumb.jpg',
    });
  });

  test('보낸 사람이 없는 FOLLOW는 이름 없는 문구이고 누를 곳이 없다', () => {
    const view = toNotificationView(makeNotification({ type: 'FOLLOW', sender: null }));
    expect(view).toMatchObject({
      kind: 'follow',
      messageKey: 'notifications.message.followNoName',
      name: null,
      target: null,
    });
  });

  test('dataUid가 없는 좋아요는 누를 곳이 없다', () => {
    expect(toNotificationView(makeNotification({ dataUid: null })).target).toBeNull();
  });

  test('내 운동 완료는 이름 없는 문구다', () => {
    const view = toNotificationView(makeNotification({ type: 'MY_ACTIVITY', sender: null }));
    expect(view.messageKey).toBe('notifications.message.myActivity');
  });

  test('이전 기록 불러오기는 system이고 누를 곳이 없다', () => {
    const started = toNotificationView(makeNotification({ type: 'TERRA_BACKFILL_STARTED' }));
    const completed = toNotificationView(makeNotification({ type: 'TERRA_BACKFILL_COMPLETED' }));
    expect(started).toMatchObject({
      kind: 'system',
      messageKey: 'notifications.message.backfillStarted',
      target: null,
    });
    expect(completed.messageKey).toBe('notifications.message.backfillCompleted');
  });

  test('SYSTEM_ALERT는 서버 문구를 그대로 쓴다', () => {
    const view = toNotificationView(
      makeNotification({ type: 'SYSTEM_ALERT', sender: null, messageText: '점검 안내' }),
    );
    expect(view).toMatchObject({ kind: 'system', serverMessage: '점검 안내', target: null });
  });

  test('객체 기본 속성과 같은 이름의 종류도 모르는 종류로 본다', () => {
    for (const type of ['constructor', 'toString', '__proto__']) {
      expect(toNotificationView(makeNotification({ type }))).toMatchObject({
        kind: 'system',
        messageKey: 'notifications.message.unknown',
      });
    }
  });

  test('모르는 종류는 system이고 새 알림 문구, 누를 곳이 없다', () => {
    const view = toNotificationView(makeNotification({ type: 'SOMETHING_NEW' }));
    expect(view).toMatchObject({
      kind: 'system',
      messageKey: 'notifications.message.unknown',
      serverMessage: null,
      target: null,
      thumbnailUri: null,
    });
  });
});

describe('groupNotifications', () => {
  // 기기 시간대와 상관없이 같은 결과가 나오게 now를 정오로 잡고 하루 단위로만 비교한다
  const now = new Date(2026, 11, 13, 12, 0, 0);
  const at = (daysAgo: number, hour = 9) =>
    new Date(2026, 11, 13 - daysAgo, hour, 0, 0).toISOString();

  test('오늘, 이번 주, 이번 달, 이전 활동으로 나누고 빈 구역은 뺀다', () => {
    const items = [
      makeNotification({ id: 1, createdAt: at(0) }),
      makeNotification({ id: 2, createdAt: at(3) }),
      makeNotification({ id: 3, createdAt: at(20) }),
      makeNotification({ id: 4, createdAt: at(40) }),
      makeNotification({ id: 5, createdAt: at(41) }),
    ];

    const sections = groupNotifications(items, now);

    expect(sections.map((s) => [s.key, s.data.map((n) => n.id)])).toEqual([
      ['today', [1]],
      ['thisWeek', [2]],
      ['thisMonth', [3]],
      ['earlier', [4, 5]],
    ]);
  });

  test('어제 밤은 오늘이 아니다', () => {
    const sections = groupNotifications([makeNotification({ createdAt: at(1, 23) })], now);
    expect(sections.map((s) => s.key)).toEqual(['thisWeek']);
  });

  test('없으면 빈 배열', () => {
    expect(groupNotifications([], now)).toEqual([]);
  });
});
