import type { CommentPage, PostComment } from '../types';

export function makeComment(overrides: Partial<PostComment> = {}): PostComment {
  return {
    id: 1,
    content: '오늘도 멋진 라이딩이네요',
    createdAt: '2026-12-11T03:00:00Z',
    author: { id: 3, nickname: '라이더', profileImageUrl: 'https://cdn.test/rider.png' },
    ...overrides,
  };
}

export function makeCommentPage(
  comments: PostComment[],
  nextCursor: string | null = null,
): CommentPage {
  return { comments, nextCursor, hasNext: nextCursor !== null };
}
