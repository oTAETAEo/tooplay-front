import { withCommentDelta, withLike } from './post-social';

describe('withLike', () => {
  const base = { isLiked: false, likeCount: 10, commentCount: 2, url: 'https://tooplay.app/p/1' };

  test('좋아요를 켜면 수를 하나 올리고 다른 필드는 유지한다', () => {
    expect(withLike(base, true)).toEqual({ ...base, isLiked: true, likeCount: 11 });
  });

  test('좋아요를 끄면 수를 하나 내린다', () => {
    expect(withLike({ ...base, isLiked: true }, false)).toEqual({
      ...base,
      isLiked: false,
      likeCount: 9,
    });
  });

  test('수가 0일 때 꺼도 음수가 되지 않는다', () => {
    expect(withLike({ ...base, likeCount: 0 }, false).likeCount).toBe(0);
  });
});

describe('withCommentDelta', () => {
  const base = { isLiked: true, likeCount: 5, commentCount: 1 };

  test('댓글 수를 더하고 뺀다', () => {
    expect(withCommentDelta(base, 1)).toEqual({ ...base, commentCount: 2 });
    expect(withCommentDelta(base, -1)).toEqual({ ...base, commentCount: 0 });
  });

  test('0 아래로 내려가지 않는다', () => {
    expect(withCommentDelta({ ...base, commentCount: 0 }, -1).commentCount).toBe(0);
  });
});
