import { clampCrop, frameSize, minCoverScale, outputSize } from './geometry';

const photo = { width: 4000, height: 3000 };
const box = { width: 360, height: 400 };

describe('frameSize', () => {
  it('1:1은 상자 안 가장 큰 정사각형이다', () => {
    expect(frameSize('1:1', photo, box)).toEqual({ width: 360, height: 360 });
  });

  it('16:9는 너비를 채운다', () => {
    expect(frameSize('16:9', photo, box)).toEqual({ width: 360, height: 202.5 });
  });

  it('4:5는 높이에 맞춘다', () => {
    expect(frameSize('4:5', photo, box)).toEqual({ width: 320, height: 400 });
  });

  it('원본은 사진 비율, 90° 돌리면 가로세로가 바뀐다', () => {
    expect(frameSize('original', photo, box)).toEqual({ width: 360, height: 270 });
    expect(frameSize('original', photo, box, 1)).toEqual({ width: 300, height: 400 });
  });
});

describe('minCoverScale', () => {
  it('비율이 같고 돌리지 않으면 틀에 딱 맞는 배율이다', () => {
    expect(minCoverScale(photo, { width: 400, height: 300 }, 0, 0)).toBeCloseTo(0.1);
  });

  it('기울이면 더 크게 확대해야 틀이 비지 않는다', () => {
    const frame = { width: 400, height: 300 };
    expect(minCoverScale(photo, frame, 0, 45)).toBeGreaterThan(minCoverScale(photo, frame, 0, 0));
  });

  it('90° 돌리면 가로세로를 바꿔 계산한다', () => {
    expect(minCoverScale(photo, { width: 300, height: 400 }, 1, 0)).toBeCloseTo(0.1);
  });
});

describe('clampCrop', () => {
  const frame = { width: 400, height: 300 };

  it('배율은 1보다 작아지지 않는다', () => {
    expect(clampCrop({ x: 0, y: 0, scale: 0.5 }, photo, frame, 0, 0).scale).toBe(1);
  });

  it('확대하지 않으면 옮길 수 없다', () => {
    expect(clampCrop({ x: 0.3, y: -0.2, scale: 1 }, photo, frame, 0, 0)).toEqual({
      x: 0,
      y: 0,
      scale: 1,
    });
  });

  it('두 배로 확대하면 틀 너비의 절반까지 옮길 수 있다', () => {
    const crop = clampCrop({ x: 0.9, y: -0.9, scale: 2 }, photo, frame, 0, 0);
    expect(crop.x).toBeCloseTo(0.5);
    expect(crop.y).toBeCloseTo(-0.5);
  });
});

describe('outputSize', () => {
  it('긴 변을 2160으로 맞추고 비율을 지킨다', () => {
    expect(outputSize({ width: 360, height: 450 }, 4032)).toEqual({ width: 1728, height: 2160 });
  });

  it('원본이 작으면 원본 긴 변을 쓴다', () => {
    expect(outputSize({ width: 360, height: 450 }, 1000)).toEqual({ width: 800, height: 1000 });
  });
});
