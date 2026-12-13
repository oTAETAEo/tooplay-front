import { uniqueBy, uniqueById } from './unique';

describe('uniqueById', () => {
  it('같은 id는 먼저 온 것만 남기고 순서를 지킨다', () => {
    const items = [
      { id: 1, v: 'a' },
      { id: 2, v: 'b' },
      { id: 1, v: 'c' },
      { id: 3, v: 'd' },
    ];
    expect(uniqueById(items)).toEqual([
      { id: 1, v: 'a' },
      { id: 2, v: 'b' },
      { id: 3, v: 'd' },
    ]);
  });

  it('빈 목록은 빈 목록이다', () => {
    expect(uniqueById([])).toEqual([]);
  });
});

describe('uniqueBy', () => {
  it('고른 key로 중복을 빼고 먼저 온 것을 남긴다', () => {
    const items = [
      { postId: 7, v: 'a' },
      { postId: 8, v: 'b' },
      { postId: 7, v: 'c' },
    ];
    expect(uniqueBy(items, (item) => item.postId)).toEqual([
      { postId: 7, v: 'a' },
      { postId: 8, v: 'b' },
    ]);
  });
});
