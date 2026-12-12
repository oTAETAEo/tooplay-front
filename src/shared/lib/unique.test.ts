import { uniqueById } from './unique';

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
