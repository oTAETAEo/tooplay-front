import { resizeStart } from './resize-motion';

const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
type R = ReturnType<typeof rect>;
const values = (from: R, to: R) => ({
  currentGlobalOriginX: from.x,
  currentGlobalOriginY: from.y,
  currentWidth: from.width,
  currentHeight: from.height,
  targetGlobalOriginX: to.x,
  targetGlobalOriginY: to.y,
  targetWidth: to.width,
  targetHeight: to.height,
});

test('시트가 열려 사진이 작아지고 위로 가면, 옛 가운데·크기에서 출발한다', () => {
  // 402×402 사진(가운데 y 401) → 340×340(가운데 y 340)
  const start = resizeStart(values(rect(0, 200, 402, 402), rect(31, 170, 340, 340)));
  expect(start).toEqual({ shiftX: 0, shiftY: 61, scale: 402 / 340, shrinking: true });
});

test('시트가 닫혀 사진이 커지면 작은 쪽에서 출발하고 닫히는 시간으로 움직인다', () => {
  const start = resizeStart(values(rect(31, 170, 340, 340), rect(0, 200, 402, 402)));
  expect(start).toEqual({ shiftX: 0, shiftY: -61, scale: 340 / 402, shrinking: false });
});

test('가운데가 그대로면(비율·회전만 바뀌면) 움직이지 않는다', () => {
  expect(resizeStart(values(rect(0, 200, 402, 402), rect(0, 250, 402, 302)))).toBeNull();
});
