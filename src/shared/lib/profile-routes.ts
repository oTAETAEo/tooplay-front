import { router } from 'expo-router';

/**
 * 프로필로 가는 길. 홈 피드, 쇽, 글 상세에서 작성자를 누르면 쓴다.
 * 남의 프로필 화면은 아직 없어서 내 글일 때만 내 프로필 탭(app/(tabs)/profile.tsx)으로 간다.
 */

/** 작성자가 나인지. 내 id(예전에 로그인한 기기는 모를 수 있다)나 작성자 id를 모르면 false */
export function isMe(authorId: number | null | undefined, myUserId: number | null) {
  return myUserId != null && authorId === myUserId;
}

/** 내 프로필 탭으로 간다. 글 상세처럼 탭 위에 쌓인 화면에서 불러도 탭으로 돌아가 프로필 탭을 연다 */
export function openMyProfile() {
  router.navigate('/profile');
}
