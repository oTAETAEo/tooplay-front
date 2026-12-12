import { INITIAL_EDIT } from './edit-state';
import { clampCrop, frameSize, minCoverScale, outputSize, photoTransform } from './geometry';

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

describe('photoTransform', () => {
  const frame = { width: 400, height: 300 };

  it('처음 상태는 틀 가운데에 꽉 채운다', () => {
    expect(photoTransform(photo, INITIAL_EDIT, frame)).toEqual({
      centerX: 200,
      centerY: 150,
      rotation: 0,
      scale: expect.closeTo(0.1),
    });
  });

  it('이동, 확대, 90° 돌리기, 기울기를 함께 반영한다', () => {
    const state = {
      ...INITIAL_EDIT,
      crop: { x: 0.25, y: -0.1, scale: 2 },
      rotate90: 1 as const,
      straighten: 10,
    };
    const result = photoTransform(photo, state, frame);
    expect(result.centerX).toBeCloseTo(300);
    expect(result.centerY).toBeCloseTo(120);
    expect(result.rotation).toBeCloseTo((100 * Math.PI) / 180);
    expect(result.scale).toBeCloseTo(minCoverScale(photo, frame, 1, 10) * 2);
  });

  it('크기만 다른 틀(화면과 결과 파일)에서 같은 비율로 그린다', () => {
    const big = { width: 4000, height: 3000 };
    const state = { ...INITIAL_EDIT, crop: { x: 0.1, y: 0, scale: 1.5 } };
    const small = photoTransform(photo, state, frame);
    const large = photoTransform(photo, state, big);
    expect(large.centerX / big.width).toBeCloseTo(small.centerX / frame.width);
    expect(large.scale / small.scale).toBeCloseTo(10);
  });
});

describe('clampCrop의 소수 오차', () => {
  // 원본 비율·배율 1이면 틀이 사진과 꼭 맞아 옮길 수 없다. 오차(1e-14)로 아주 작은 이동이 남으면
  // 안 고친 사진이 고친 것으로 보여 다시 압축된다(리뷰에서 찾은 크기들)
  it.each([
    [
      { width: 2160, height: 1440 },
      { width: 430, height: 700 },
    ],
    [
      { width: 1440, height: 2160 },
      { width: 375, height: 455.5 },
    ],
  ])('사진 %o, 영역 %o에서 원본 비율 배율 1은 이동이 정확히 0이다', (image, box) => {
    const frame = frameSize('original', image, box, 0);
    const crop = clampCrop({ x: 0.3, y: -0.2, scale: 1 }, image, frame, 0, 0);
    expect(crop.x).toBe(0);
    expect(crop.y).toBe(0);
  });
});
