import { ADJUST_KEYS, FILTERS, INITIAL_EDIT } from './edit-state';
import { IDENTITY_MATRIX, buildColorMatrix } from './color-matrix';

const base = INITIAL_EDIT.adjust;
const OFFSETS = [4, 9, 14];

function rgbRows(m: number[]) {
  return [0, 1, 2].map((r) => m.slice(r * 5, r * 5 + 3));
}

describe('buildColorMatrix', () => {
  it('조정 없이 normal이면 단위 행렬이다', () => {
    expect(buildColorMatrix(base, 'normal')).toEqual(IDENTITY_MATRIX);
  });

  it('밝기를 올리면 RGB 오프셋이 커지고 내리면 작아진다', () => {
    const up = buildColorMatrix({ ...base, brightness: 100 }, 'normal');
    const down = buildColorMatrix({ ...base, brightness: -100 }, 'normal');
    OFFSETS.forEach((i) => {
      expect(up[i]).toBeGreaterThan(0);
      expect(down[i]).toBeLessThan(0);
    });
  });

  it('채도를 -100으로 하면 회색이 된다(세 행이 같다)', () => {
    const [r, g, b] = rgbRows(buildColorMatrix({ ...base, saturation: -100 }, 'normal'));
    r.forEach((v, i) => {
      expect(g[i]).toBeCloseTo(v);
      expect(b[i]).toBeCloseTo(v);
    });
  });

  it('mono 필터는 세 행이 같다', () => {
    const [r, g, b] = rgbRows(buildColorMatrix(base, 'mono'));
    r.forEach((v, i) => {
      expect(g[i]).toBeCloseTo(v);
      expect(b[i]).toBeCloseTo(v);
    });
  });

  it('따뜻함을 올리면 빨강 오프셋이 커지고 파랑이 작아진다', () => {
    const m = buildColorMatrix({ ...base, warmth: 100 }, 'normal');
    expect(m[4]).toBeGreaterThan(0);
    expect(m[14]).toBeLessThan(0);
  });

  it('모든 조정과 필터 조합이 길이 20의 유한수다', () => {
    FILTERS.forEach((filter) => {
      ADJUST_KEYS.forEach((key) => {
        [-100, 100].forEach((value) => {
          const m = buildColorMatrix({ ...base, [key]: value }, filter);
          expect(m).toHaveLength(20);
          m.forEach((v) => expect(Number.isFinite(v)).toBe(true));
        });
      });
    });
  });
});
