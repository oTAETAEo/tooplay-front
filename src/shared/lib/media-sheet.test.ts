import { MEDIA_SHEET_RADIUS, mediaShrink } from './media-sheet';

/** 상태 표시줄 높이와 쇽 글 한 장 높이(800 화면에서 탭 바를 뺀 높이쯤) */
const TOP = 50;
const HEIGHT = 720;

describe('mediaShrink', () => {
  it('시트가 없으면(Infinity) 그대로 둔다', () => {
    expect(mediaShrink({ sheetTop: Infinity, topInset: TOP, height: HEIGHT })).toEqual({
      scale: 1,
      translateY: 0,
      overlayOpacity: 1,
      borderRadius: 0,
    });
  });

  it('시트가 글 아래(탭 바 쪽)에 있으면 그대로 둔다', () => {
    const result = mediaShrink({ sheetTop: HEIGHT + 30, topInset: TOP, height: HEIGHT });
    expect(result.scale).toBe(1);
    expect(result.translateY).toBe(0);
    expect(result.overlayOpacity).toBe(1);
  });

  it('시트가 올라오면 상태 표시줄 아래와 시트 윗변 사이에 맞게 줄이고 위를 상태 표시줄 아래에 붙인다', () => {
    const sheetTop = 290;
    const { scale, translateY } = mediaShrink({ sheetTop, topInset: TOP, height: HEIGHT });
    expect(scale).toBeCloseTo((sheetTop - TOP) / HEIGHT);
    // 가운데를 기준으로 줄어든 뒤 위쪽 끝이 TOP에 오는지
    const top = HEIGHT / 2 - (HEIGHT * scale) / 2 + translateY;
    const bottom = top + HEIGHT * scale;
    expect(top).toBeCloseTo(TOP);
    expect(bottom).toBeCloseTo(sheetTop);
  });

  it('조금만 올라오면 위 여백도 그만큼만 생겨 끊기지 않는다', () => {
    const sheetTop = HEIGHT - 10;
    const { scale, translateY } = mediaShrink({ sheetTop, topInset: TOP, height: HEIGHT });
    const top = HEIGHT / 2 - (HEIGHT * scale) / 2 + translateY;
    expect(top).toBeCloseTo(10);
    expect(scale).toBeCloseTo((sheetTop - 10) / HEIGHT);
  });

  it('많이 줄면 글 위의 버튼과 글자를 숨기고, 둥근 모서리는 줄어든 뒤에도 같은 크기로 보인다', () => {
    const result = mediaShrink({ sheetTop: 290, topInset: TOP, height: HEIGHT });
    expect(result.overlayOpacity).toBe(0);
    expect(result.borderRadius * result.scale).toBeCloseTo(MEDIA_SHEET_RADIUS);
  });

  it('시트가 상태 표시줄까지 덮어도 0보다 작게 줄이지 않는다', () => {
    const result = mediaShrink({ sheetTop: TOP - 5, topInset: TOP, height: HEIGHT });
    expect(result.scale).toBe(0);
    expect(Number.isFinite(result.borderRadius)).toBe(true);
  });
});
