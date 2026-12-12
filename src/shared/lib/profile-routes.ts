import { router } from 'expo-router';

/**
 * 프로필로 가는 길. 홈 피드, 쇽, 글 상세에서 작성자(내 글이든 남의 글이든)를 누르면 쓴다.
 * 인스타그램처럼 탭을 바꾸지 않고 탭 위에 프로필 화면(app/user/[userId].tsx)을 쌓는다.
 * 그래서 탭 바가 가려지고, 오른쪽에서 밀려 들어오고, 옆으로 밀어 뒤로 간다.
 */

/** 작성자가 나인지. 내 id(예전에 로그인한 기기는 모를 수 있다)나 작성자 id를 모르면 false */
export function isMe(authorId: number | null | undefined, myUserId: number | null) {
  return myUserId != null && authorId === myUserId;
}

/** 탭 위에 그 회원의 프로필 화면을 쌓는다. 내 id면 라우트 파일이 내 프로필을 보인다 */
export function openProfile(userId: number) {
  router.push({ pathname: '/user/[userId]', params: { userId: String(userId) } });
}

/** 프로필 라우트의 `[userId]` 파라미터(문자열)를 id로 바꾼다. 빈 값이나 양의 정수가 아니면 null */
export function parseUserId(value: string | undefined) {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : null;
}
