import type { PostComment } from './types';

/**
 * 삭제 메뉴를 보일지. 백엔드는 댓글 작성자와 글 작성자에게만 삭제를 허락한다.
 * 내 회원 id를 모르면(예전에 로그인한 기기) 보여 주고 서버의 판단(COMMENT_001)에 맡긴다.
 */
export function canDeleteComment(
  comment: PostComment,
  { myUserId, postAuthorId }: { myUserId: number | null; postAuthorId: number | null },
): boolean {
  if (myUserId === null) return true;
  return comment.author?.id === myUserId || postAuthorId === myUserId;
}
