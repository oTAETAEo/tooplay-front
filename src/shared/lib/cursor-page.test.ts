import { nextCursor } from './cursor-page';

test('다음 쪽이 있고 커서가 있을 때만 커서를 그대로 넘긴다', () => {
  expect(nextCursor({ hasNext: true, nextCursor: 'abc' })).toBe('abc');
  expect(nextCursor({ hasNext: true, nextCursor: { id: 3 } })).toEqual({ id: 3 });
  expect(nextCursor({ hasNext: true, nextCursor: 0 })).toBe(0);
  expect(nextCursor({ hasNext: true, nextCursor: null })).toBeUndefined();
  expect(nextCursor({ hasNext: false, nextCursor: 'abc' })).toBeUndefined();
});
