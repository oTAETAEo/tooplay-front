import { api } from './client';

/*
 * 글 하나에 하는 일(좋아요, 조회 기록). 홈 피드, 쇽, 글 상세가 함께 쓴다.
 * 각 화면의 캐시 고치기(좋아요 수 등)는 기능의 queries.ts가 한다.
 */

/** 좋아요. 성공하면 본문 없이 응답한다 */
export function likePost(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/like`);
}

/** 좋아요 취소 */
export function unlikePost(postId: number) {
  return api.delete<void>(`/api/v1/post/${postId}/like`);
}

/** 글을 열었다고 서버에 알린다(조회수). 본문 없이 응답한다 */
export function recordPostView(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/view`);
}
