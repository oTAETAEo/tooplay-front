import { api } from '@/shared/api/client';

import type { CommentPage } from './types';

export const COMMENT_PAGE_SIZE = 20;
/** 백엔드 CommentCreateRequest의 @Size(max = 500) */
export const COMMENT_MAX_LENGTH = 500;

const commentsPath = (postId: number) => `/api/v1/post/${postId}/comment`;

/** 댓글 목록. 첫 페이지는 커서 없이 부른다. */
export function getComments(postId: number, cursor: string | null, size = COMMENT_PAGE_SIZE) {
  return api.get<CommentPage>(commentsPath(postId), {
    params: cursor === null ? { size } : { cursor, size },
  });
}

export function createComment(postId: number, content: string) {
  return api.post<{ commentId: number }>(commentsPath(postId), { content });
}

/** 댓글 작성자나 글 작성자만 지울 수 있다. 성공하면 본문 없이(204) 응답한다. */
export function deleteComment(postId: number, commentId: number) {
  return api.delete<void>(`${commentsPath(postId)}/${commentId}`);
}

/** 신고 사유는 아직 받지 않는다(백엔드도 본문을 비워 둔다). */
export function reportComment(postId: number, commentId: number) {
  return api.post<void>(`${commentsPath(postId)}/${commentId}/report`);
}
