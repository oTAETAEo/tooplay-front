/**
 * 알림 v2(ADR-0014). 서버 필드 이름은 api.ts에서 앱 이름으로 바꾼다.
 * type은 서버가 종류를 늘려도 화면이 깨지지 않게 문자열로 받는다(모르는 종류는 presentation.ts가 system으로 보인다).
 */
export type NotificationType =
  | 'FOLLOW'
  | 'LIKE'
  | 'COMMENT'
  | 'POST_PUBLISHED'
  | 'MY_ACTIVITY'
  | 'FOLLOWER_ACTIVITY'
  | 'TERRA_BACKFILL_STARTED'
  | 'TERRA_BACKFILL_COMPLETED'
  | 'SYSTEM_ALERT';

/** 알림을 만든 회원. 저장된 값이 아니라 조회할 때의 닉네임과 사진이다 */
export type NotificationSender = {
  userId: number;
  nickName: string;
  profileImage: string | null;
};

export type AppNotification = {
  id: number;
  type: NotificationType | (string & {});
  /** 서버의 종류별 고정 문구(한국어). SYSTEM_ALERT만 화면에 쓴다 */
  messageText: string | null;
  /** FOLLOW, LIKE, COMMENT, POST_PUBLISHED, FOLLOWER_ACTIVITY에만 있다. 탈퇴했으면 null */
  sender: NotificationSender | null;
  /** 대개 postId. 종류마다 뜻이 다르다(백필은 연동 id) */
  dataUid: number | null;
  /** dataUid가 글이면 그 글의 대표 썸네일. 지워진 글이면 null */
  thumbnailUrl: string | null;
  isRead: boolean;
  /** UTC 문자열. 보여 줄 때만 기기 시간대로 바꾼다 */
  createdAt: string;
};

/** 서버가 만든 커서. 해석하지 않고 그대로 넘긴다 */
export type NotificationCursor = string | number;

export type NotificationPage = {
  items: AppNotification[];
  nextCursor: NotificationCursor | null;
  hasNext: boolean;
};
