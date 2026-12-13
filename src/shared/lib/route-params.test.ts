import { parseRouteId } from './route-params';

test('양의 정수 문자열만 id로, 나머지는 null', () => {
  expect(parseRouteId('7')).toBe(7);
  expect(parseRouteId(undefined)).toBeNull();
  expect(parseRouteId('')).toBeNull();
  expect(parseRouteId('0')).toBeNull();
  expect(parseRouteId('-3')).toBeNull();
  expect(parseRouteId('1.5')).toBeNull();
  expect(parseRouteId('abc')).toBeNull();
});
