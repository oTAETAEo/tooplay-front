import { readPush } from './push';

// 서버(FcmPushNotificationAdapter)가 보내는 data는 모두 문자열이다
describe('readPush', () => {
  test('좋아요는 그 글 상세로 간다', () => {
    expect(
      readPush({
        type: 'LIKE',
        targetUserUid: '1',
        notificationId: '101',
        senderUserUid: '2',
        dataUid: '555',
      }),
    ).toEqual({ notificationId: 101, type: 'LIKE', target: { screen: 'post', postId: 555 } });
  });

  test('댓글은 그 글 상세 위 댓글 시트로 간다', () => {
    expect(readPush({ type: 'COMMENT', notificationId: '7', dataUid: '30' }).target).toEqual({
      screen: 'comments',
      postId: 30,
    });
  });

  test('팔로우는 보낸 사람 프로필로 간다', () => {
    expect(readPush({ type: 'FOLLOW', notificationId: '8', senderUserUid: '42' }).target).toEqual({
      screen: 'profile',
      userId: 42,
    });
  });

  test('내 운동, 팔로우하는 사람의 운동, 새 글은 글 상세로 간다', () => {
    for (const type of ['MY_ACTIVITY', 'FOLLOWER_ACTIVITY', 'POST_PUBLISHED']) {
      expect(readPush({ type, senderUserUid: '2', dataUid: '9' }).target).toEqual({
        screen: 'post',
        postId: 9,
      });
    }
  });

  test('갈 곳이 없으면(시스템 알림, 모르는 종류, 글 id 없음) target이 null이다', () => {
    expect(readPush({ type: 'SYSTEM_ALERT', notificationId: '1' }).target).toBeNull();
    expect(readPush({ type: 'TERRA_BACKFILL_COMPLETED', dataUid: '3' }).target).toBeNull();
    expect(readPush({ type: 'NEW_KIND', dataUid: '3' }).target).toBeNull();
    expect(readPush({ type: 'LIKE' }).target).toBeNull();
    expect(readPush({ type: 'FOLLOW' }).target).toBeNull();
  });

  test('숫자가 아닌 id는 없는 것으로 본다', () => {
    expect(readPush({ type: 'LIKE', notificationId: 'abc', dataUid: '1.5' })).toEqual({
      notificationId: null,
      type: 'LIKE',
      target: null,
    });
    expect(readPush({ type: 'LIKE', dataUid: '-3' }).target).toBeNull();
    expect(readPush({ type: 'LIKE', dataUid: '' }).target).toBeNull();
  });

  test('data가 없거나 종류가 문자열이 아니면 UNKNOWN으로 본다', () => {
    expect(readPush(undefined)).toEqual({ notificationId: null, type: 'UNKNOWN', target: null });
    expect(readPush({ type: { nested: true } }).type).toBe('UNKNOWN');
  });
});
