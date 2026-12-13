import {
  canPresentWorkoutSheet,
  newestWorkoutOpenedFromPush,
  noteWorkoutOpenedFromPush,
} from './workout-done';

describe('canPresentWorkoutSheet', () => {
  test.each(['/', '/notifications', '/post/3', '/user/7', '/search'])('%s에서는 띄운다', (path) => {
    expect(canPresentWorkoutSheet(path)).toBe(true);
  });

  test.each([
    '/post/3/edit',
    '/post/3/comments',
    '/post/3/menu',
    '/profile-edit',
    '/profile-edit/scope',
    '/workout-done',
  ])('%s에서는 하던 일을 가리지 않게 기다린다', (path) => {
    expect(canPresentWorkoutSheet(path)).toBe(false);
  });
});

describe('푸시로 연 운동 알림', () => {
  test('처음에는 없고(0), 가장 큰 알림 id를 기억한다', () => {
    expect(newestWorkoutOpenedFromPush()).toBe(0);
    noteWorkoutOpenedFromPush(12);
    noteWorkoutOpenedFromPush(9);
    expect(newestWorkoutOpenedFromPush()).toBe(12);
  });
});
