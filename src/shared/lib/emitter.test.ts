import { createEmitter } from './emitter';

test('듣는 쪽 모두에 값을 보내고, 그만 들으면 보내지 않는다', () => {
  const emitter = createEmitter<[number, boolean]>();
  const a = jest.fn();
  const b = jest.fn();
  const stopA = emitter.subscribe(a);
  emitter.subscribe(b);

  emitter.emit(1, true);
  stopA();
  emitter.emit(2, false);

  expect(a.mock.calls).toEqual([[1, true]]);
  expect(b.mock.calls).toEqual([
    [1, true],
    [2, false],
  ]);
});
