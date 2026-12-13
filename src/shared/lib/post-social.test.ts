import { withCommentDelta, withLike } from './post-social';

const social = { isLiked: false, likeCount: 3, commentCount: 1, extra: 'kept' };

test('좋아요를 누르면 하나 늘고, 떼면 하나 줄되 0 아래로 내려가지 않는다', () => {
  expect(withLike(social, true)).toEqual({ ...social, isLiked: true, likeCount: 4 });
  expect(withLike({ ...social, isLiked: true, likeCount: 0 }, false)).toEqual({
    ...social,
    isLiked: false,
    likeCount: 0,
  });
});

test('댓글 수는 더하고 빼되 0 아래로 내려가지 않는다', () => {
  expect(withCommentDelta(social, 1).commentCount).toBe(2);
  expect(withCommentDelta({ ...social, commentCount: 0 }, -1).commentCount).toBe(0);
  expect(withCommentDelta(social, 1).extra).toBe('kept');
});
