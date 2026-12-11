/** 백엔드 CommentItemResponse(GET /api/v1/post/{postId}/comment) */
export type CommentAuthor = {
  id: number;
  nickname: string | null;
  profileImageUrl: string | null;
};

export type PostComment = {
  id: number;
  content: string;
  /** UTC 시각(Instant) */
  createdAt: string;
  /** 탈퇴한 회원이면 null */
  author: CommentAuthor | null;
};

/** 최신 댓글이 먼저 온다. 커서는 해석하지 않고 그대로 넘긴다(ADR-0003). */
export type CommentPage = {
  comments: PostComment[];
  nextCursor: string | null;
  hasNext: boolean;
};
