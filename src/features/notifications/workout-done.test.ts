import { canPresentWorkoutSheet } from './workout-done';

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
