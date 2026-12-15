/*
 * 글의 좋아요·댓글 수를 고친 값. 홈 피드, 쇽, 글 상세 캐시가 같은 규칙으로 바꾼다(0 아래로 내려가지 않는다).
 */

/** 좋아요를 누르거나 뗀 뒤의 좋아요 상태와 수 */
export function withLike<T extends { isLiked: boolean; likeCount: number }>(
  social: T,
  liked: boolean,
): T {
  return { ...social, isLiked: liked, likeCount: Math.max(0, social.likeCount + (liked ? 1 : -1)) };
}

/** 댓글을 쓰거나(1) 지운(-1) 뒤의 댓글 수 */
export function withCommentDelta<T extends { commentCount: number }>(social: T, delta: 1 | -1): T {
  return { ...social, commentCount: Math.max(0, social.commentCount + delta) };
}
