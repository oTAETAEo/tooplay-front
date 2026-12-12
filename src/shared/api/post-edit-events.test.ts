import { notifyPostEdited, subscribePostEdits } from './post-edit-events';

describe('post-edit-events', () => {
  test('구독하면 고친 글 id를 받고, 해지하면 더 받지 않는다', () => {
    const listener = jest.fn();
    const unsubscribe = subscribePostEdits(listener);

    notifyPostEdited(7);
    expect(listener).toHaveBeenCalledWith(7);

    unsubscribe();
    notifyPostEdited(8);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
