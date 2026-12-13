import {
  Skia,
  TextAlign as SkTextAlign,
  type SkParagraph,
  type SkTypeface,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import type { TextAlign, TextStyle } from './edit-state';
import { readableTextOn } from './text-color';
import { DEVICE_OS, textFontSpec } from './text-fonts';

/** 글자 기본 크기: 틀 너비의 8%(360 너비 틀에서 약 29). 글자 스타일의 size를 곱한다 */
export const TEXT_SIZE_RATIO = 0.08;
/** 이 너비(틀 너비 비율)를 넘는 줄은 다음 줄로 넘긴다. 입력창도 같은 너비에서 줄을 바꾼다 */
export const TEXT_WRAP_RATIO = 0.84;
const LINE_HEIGHT = 1.2;
/** 글자 배경(줄마다 둥근 사각)의 좌우·위아래 여백과 모서리, 글자 크기 비율. 입력창 배경도 같은 값을 쓴다 */
export const BACKGROUND_PAD_X = 0.3;
const BACKGROUND_PAD_Y = 0.12;
export const BACKGROUND_RADIUS = 0.28;

export type EditorFonts = {
  regular: SkTypeface;
  bold: SkTypeface;
  /** 사진 위 글자 문단이 Pretendard(굵기별)를 찾는 곳. 기기 글꼴은 Skia가 기기에서 찾는다 */
  provider: SkTypefaceFontProvider;
};

/** 배경을 깐 글자의 글자 색 */
export type TextInk = { light: string; dark: string };

export type TextBlock = {
  paragraph: SkParagraph;
  /** 배경까지 포함한 크기. 글자 가운데가 (0, 0)이 되게 그린다 */
  width: number;
  height: number;
  /** 문단을 그릴 왼쪽 위와 문단 너비(배경 여백 없이). Paragraph 요소는 이 너비로 다시 줄을 나눈다 */
  textWidth: number;
  x: number;
  y: number;
  /** 배경을 켰으면 줄마다 둥근 사각(가운데 기준 좌표) */
  backgrounds: { x: number; y: number; width: number; height: number; r: number }[];
};

const SK_ALIGN: Record<TextAlign, SkTextAlign> = {
  left: SkTextAlign.Left,
  center: SkTextAlign.Center,
  right: SkTextAlign.Right,
};

/** 글자 색. 배경을 켜면 배경(고른 색) 위에서 읽히는 밝은·어두운 색을 쓴다 */
export function textInkColor(style: Pick<TextStyle, 'color' | 'background'>, ink: TextInk) {
  return style.background ? readableTextOn(style.color, ink) : style.color;
}

export function textFontSize(style: Pick<TextStyle, 'size'>, frameWidth: number) {
  return frameWidth * TEXT_SIZE_RATIO * style.size;
}

/**
 * 글자 한 개를 Skia 문단으로 만든다. 화면 캔버스와 결과 파일이 같은 함수를 써서 같은 그림이 나온다.
 * 줄은 틀 너비에 맞춰 넘기고(입력창과 같게), 문단 너비를 가장 긴 줄로 줄여 정렬이 글자 덩어리 안에서 일어나게 한다.
 */
export function buildTextBlock(
  text: string,
  style: TextStyle,
  frameWidth: number,
  fonts: EditorFonts,
  ink: TextInk,
): TextBlock {
  const fontSize = textFontSize(style, frameWidth);
  const spec = textFontSpec(style.font, DEVICE_OS);
  const color = textInkColor(style, ink);
  const paragraph = Skia.ParagraphBuilder.Make({ textAlign: SK_ALIGN[style.align] }, fonts.provider)
    .pushStyle({
      color: Skia.Color(color),
      fontFamilies: spec.families,
      fontSize,
      fontStyle: { weight: spec.weight },
      heightMultiplier: LINE_HEIGHT,
    })
    .addText(text)
    .build();
  paragraph.layout(frameWidth * TEXT_WRAP_RATIO);
  const textWidth = Math.ceil(paragraph.getLongestLine()) + 1;
  paragraph.layout(textWidth);
  const textHeight = paragraph.getHeight();

  const padX = style.background ? fontSize * BACKGROUND_PAD_X : 0;
  const padY = style.background ? fontSize * BACKGROUND_PAD_Y : 0;
  const x = -textWidth / 2;
  const y = -textHeight / 2;
  const backgrounds = style.background
    ? paragraph
        .getLineMetrics()
        .filter((line) => line.width > 0)
        .map((line) => ({
          x: x + line.left - padX,
          y: y + line.baseline - line.ascent - padY,
          width: line.width + padX * 2,
          height: line.ascent + line.descent + padY * 2,
          r: fontSize * BACKGROUND_RADIUS,
        }))
    : [];
  return {
    paragraph,
    textWidth,
    width: textWidth + padX * 2,
    height: textHeight + padY * 2,
    x,
    y,
    backgrounds,
  };
}
