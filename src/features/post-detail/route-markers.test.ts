import { routeMarkers } from './route-markers';

const route = [
  { lat: 37.5, lng: 126.9 },
  { lat: 37.7, lng: 127.3 },
  { lat: 37.9, lng: 127.7 },
];

describe('routeMarkers', () => {
  test('꼬리표는 경로 안쪽(가운데 쪽)에 붙어 지도 가장자리에서 잘리지 않는다', () => {
    const markers = routeMarkers(route[0], route[2], route);
    expect(markers).toEqual([
      { kind: 'start', point: route[0], side: 'right', shift: 'none' },
      { kind: 'finish', point: route[2], side: 'left', shift: 'none' },
    ]);
  });

  test('출발과 도착이 가까우면(왕복) 같은 쪽에 두고 위아래로 벌린다', () => {
    const loop = [
      { lat: 37.58, lng: 126.9 },
      { lat: 37.55, lng: 127.2 },
      { lat: 37.5, lng: 127.1 },
      { lat: 37.581, lng: 126.905 },
    ];
    const markers = routeMarkers(loop[0], loop[3], loop);
    expect(markers.map(({ kind, side, shift }) => ({ kind, side, shift }))).toEqual([
      { kind: 'start', side: 'right', shift: 'up' },
      { kind: 'finish', side: 'right', shift: 'down' },
    ]);
  });

  test('한쪽 끝만 있으면 그것만 돌려준다', () => {
    expect(routeMarkers(null, route[2], route)).toEqual([
      { kind: 'finish', point: route[2], side: 'left', shift: 'none' },
    ]);
    expect(routeMarkers(null, null, route)).toEqual([]);
  });

  test('경로가 한 점이면 피드처럼 왼쪽에 두고 위아래로 벌린다', () => {
    const p = { lat: 37.5, lng: 127 };
    expect(routeMarkers(p, p, [])).toEqual([
      { kind: 'start', point: p, side: 'left', shift: 'up' },
      { kind: 'finish', point: p, side: 'left', shift: 'down' },
    ]);
  });
});
