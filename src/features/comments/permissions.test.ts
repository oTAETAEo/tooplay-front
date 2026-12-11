import { canDeleteComment } from './permissions';
import { makeComment } from './test-utils/comment-fixture';

const byAuthor = (authorId: number | null) =>
  makeComment({
    author: authorId === null ? null : { id: authorId, nickname: 'n', profileImageUrl: null },
  });

describe('canDeleteComment', () => {
  test('내 댓글이면 지울 수 있다', () => {
    expect(canDeleteComment(byAuthor(7), { myUserId: 7, postAuthorId: 1 })).toBe(true);
  });

  test('내 글에 달린 남의 댓글도 지울 수 있다', () => {
    expect(canDeleteComment(byAuthor(3), { myUserId: 1, postAuthorId: 1 })).toBe(true);
  });

  test('남의 글의 남의 댓글은 지울 수 없다', () => {
    expect(canDeleteComment(byAuthor(3), { myUserId: 7, postAuthorId: 1 })).toBe(false);
  });

  test('작성자가 없는(탈퇴) 댓글은 글 작성자만 지울 수 있다', () => {
    expect(canDeleteComment(byAuthor(null), { myUserId: 7, postAuthorId: 1 })).toBe(false);
    expect(canDeleteComment(byAuthor(null), { myUserId: 1, postAuthorId: 1 })).toBe(true);
  });

  test('내 id를 모르면 지울 수 있다고 보고 서버에 맡긴다', () => {
    expect(canDeleteComment(byAuthor(3), { myUserId: null, postAuthorId: 1 })).toBe(true);
  });
});
