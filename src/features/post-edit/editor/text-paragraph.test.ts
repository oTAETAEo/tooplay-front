import { Skia } from '@shopify/react-native-skia';

import { defaultTextStyle } from './edit-state';
import { PRETENDARD } from './text-fonts';
import { buildTextBlock, type EditorFonts } from './text-paragraph';

const fonts = { provider: 'provider' } as unknown as EditorFonts;
const ink = { light: '#LIGHT', dark: '#DARK' };

/** 문단 만들기를 기록하는 가짜. 줄 하나 너비 100, 높이 40 */
function recordParagraph(lines = [{ left: 10, width: 100, baseline: 30, ascent: 24, descent: 6 }]) {
  const calls = { make: [] as unknown[], style: [] as unknown[], text: '', layout: [] as number[] };
  const paragraph = {
    layout: (width: number) => calls.layout.push(width),
    getLongestLine: () => 100.4,
    getHeight: () => 40,
    getLineMetrics: () => lines,
  };
  jest.spyOn(Skia.ParagraphBuilder, 'Make').mockImplementation((...args: unknown[]) => {
    calls.make.push(args);
    const builder = {
      pushStyle: (style: unknown) => {
        calls.style.push(style);
        return builder;
      },
      addText: (text: string) => {
        calls.text = text;
        return builder;
      },
      pop: () => builder,
      build: () => paragraph,
    };
    return builder as never;
  });
  return calls;
}

afterEach(() => jest.restoreAllMocks());

test('틀 너비에 맞춰 줄을 넘긴 뒤 가장 긴 줄 너비로 다시 나눠 글자 덩어리 안에서 정렬한다', () => {
  const calls = recordParagraph();
  const block = buildTextBlock(
    '안녕',
    { ...defaultTextStyle('#FFFFFF'), align: 'center' },
    1000,
    fonts,
    ink,
  );

  expect(calls.make[0]).toEqual([{ textAlign: 2 }, 'provider']);
  expect(calls.text).toBe('안녕');
  expect(calls.layout).toEqual([840, 102]);
  expect(calls.style[0]).toMatchObject({
    color: '#FFFFFF',
    fontFamilies: [PRETENDARD],
    fontSize: 80,
    fontStyle: { weight: 700 },
  });
  expect(block).toMatchObject({ width: 102, height: 40, x: -51, y: -20, backgrounds: [] });
});

test('글자 크기는 틀 너비 8%에 크기 배율을 곱한다', () => {
  const calls = recordParagraph();
  buildTextBlock('a', { ...defaultTextStyle('#FFFFFF'), size: 2 }, 500, fonts, ink);
  expect(calls.style[0]).toMatchObject({ fontSize: 80 });
});

test('배경을 켜면 고른 색이 줄마다 둥근 배경이 되고 글자는 읽히는 색이 된다', () => {
  const calls = recordParagraph([
    { left: 10, width: 100, baseline: 30, ascent: 24, descent: 6 },
    { left: 0, width: 0, baseline: 60, ascent: 24, descent: 6 },
  ]);
  const style = { ...defaultTextStyle('#FFC948'), background: true };
  const block = buildTextBlock('가\n', style, 1000, fonts, ink);

  expect(calls.style[0]).toMatchObject({ color: '#DARK' });
  // 빈 줄은 배경을 그리지 않는다. 여백은 글자 크기(80)의 30%, 12%
  expect(block.backgrounds).toHaveLength(1);
  expect(block.backgrounds[0].x).toBeCloseTo(-51 + 10 - 24);
  expect(block.backgrounds[0].y).toBeCloseTo(-20 + 30 - 24 - 9.6);
  expect(block.backgrounds[0].width).toBeCloseTo(148);
  expect(block.width).toBeCloseTo(102 + 48);
  expect(block.textWidth).toBe(102);
});
