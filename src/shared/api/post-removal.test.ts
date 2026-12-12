import { notifyPostRemoved, subscribePostRemovals } from './post-removal';

describe('post-removal', () => {
  test('구독하면 빠진 글 id를 받고, 해지하면 더 받지 않는다', () => {
    const listener = jest.fn();
    const unsubscribe = subscribePostRemovals(listener);

    notifyPostRemoved(7);
    expect(listener).toHaveBeenCalledWith(7);

    unsubscribe();
    notifyPostRemoved(8);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
