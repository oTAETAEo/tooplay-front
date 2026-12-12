import type { AdjustKey, FilterName } from './edit-state';

/**
 * Skia `ColorMatrix`용 4×5 행 우선 행렬(오프셋은 0~1 범위).
 * 조정 슬라이더 값(-100~100, 조도 0~100)과 필터를 행렬 곱 하나로 만든다.
 */
export type ColorMatrix = number[];

// prettier-ignore
export const IDENTITY_MATRIX: ColorMatrix = [
  1, 0, 0, 0, 0,
  0, 1, 0, 0, 0,
  0, 0, 1, 0, 0,
  0, 0, 0, 1, 0,
];

/** 사진 휘도 가중치(Rec. 709). */
const LUMA = [0.2126, 0.7152, 0.0722];

/** a ∘ b: b를 먼저 적용한 뒤 a를 적용하는 행렬. */
function compose(a: ColorMatrix, b: ColorMatrix): ColorMatrix {
  const out = new Array<number>(20).fill(0);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 5; j++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[i * 5 + k] * b[k * 5 + j];
      out[i * 5 + j] = sum + (j === 4 ? a[i * 5 + 4] : 0);
    }
  }
  return out;
}

function offset(r: number, g: number, b: number): ColorMatrix {
  // prettier-ignore
  return [
    1, 0, 0, 0, r,
    0, 1, 0, 0, g,
    0, 0, 1, 0, b,
    0, 0, 0, 1, 0,
  ];
}

/** 0.5를 가운데로 늘이거나 줄인다. */
function contrast(factor: number): ColorMatrix {
  const t = (1 - factor) * 0.5;
  // prettier-ignore
  return [
    factor, 0, 0, 0, t,
    0, factor, 0, 0, t,
    0, 0, factor, 0, t,
    0, 0, 0, 1, 0,
  ];
}

/** 0이면 회색, 1이면 그대로, 1보다 크면 진하게. */
function saturation(factor: number): ColorMatrix {
  const [lr, lg, lb] = LUMA.map((l) => l * (1 - factor));
  // prettier-ignore
  return [
    lr + factor, lg, lb, 0, 0,
    lr, lg + factor, lb, 0, 0,
    lr, lg, lb + factor, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

function chain(...steps: ColorMatrix[]): ColorMatrix {
  // 앞의 것부터 적용한다.
  return steps.reduce((acc, step) => compose(step, acc), IDENTITY_MATRIX);
}

const FADE = chain(contrast(0.8), offset(0.08, 0.08, 0.08), saturation(0.85));

const FILTER_MATRICES: Record<FilterName, ColorMatrix> = {
  normal: IDENTITY_MATRIX,
  fade: FADE,
  fadeWarm: chain(FADE, offset(0.05, 0.01, -0.05)),
  fadeCool: chain(FADE, offset(-0.04, 0, 0.06)),
  mono: chain(saturation(0), contrast(1.1)),
  vivid: chain(saturation(1.35), contrast(1.1)),
  warm: offset(0.06, 0.02, -0.06),
  cool: offset(-0.05, 0, 0.07),
};

export function buildColorMatrix(
  adjust: Record<AdjustKey, number>,
  filter: FilterName,
): ColorMatrix {
  const lux = adjust.lux / 100;
  const steps: ColorMatrix[] = [];
  if (lux !== 0) {
    // 조도: 밝기, 대비, 채도를 함께 조금씩 올리는 근사(설계 문서).
    steps.push(offset(0.12 * lux, 0.12 * lux, 0.12 * lux), contrast(1 + 0.15 * lux));
    steps.push(saturation(1 + 0.1 * lux));
  }
  if (adjust.brightness !== 0) {
    const b = (adjust.brightness / 100) * 0.25;
    steps.push(offset(b, b, b));
  }
  if (adjust.contrast !== 0) steps.push(contrast(1 + (adjust.contrast / 100) * 0.5));
  if (adjust.saturation !== 0) steps.push(saturation(1 + adjust.saturation / 100));
  if (adjust.warmth !== 0) {
    const w = (adjust.warmth / 100) * 0.1;
    steps.push(offset(w, 0, -w));
  }
  if (filter !== 'normal') steps.push(FILTER_MATRICES[filter]);
  return steps.length === 0 ? IDENTITY_MATRIX : chain(...steps);
}
