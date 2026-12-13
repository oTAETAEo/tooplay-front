/**
 * 텍스트 도구의 색. 색 줄에서 고르거나 색조·채도·밝기 막대로 정한 색을 '#RRGGBB'로 들고 있는다.
 * h는 0~360(도), s와 v는 0~1.
 */
export type Hsv = { h: number; s: number; v: number };

/** 배경을 깐 글자에서 배경이 이 밝기(상대 휘도)보다 밝으면 글자를 어둡게 쓴다. 노랑·흰색만 넘는다 */
const LIGHT_LUMINANCE = 0.5;

export function hsvToHex({ h, s, v }: Hsv): string {
  const hue = (((h % 360) + 360) % 360) / 60;
  const chroma = v * s;
  const x = chroma * (1 - Math.abs((hue % 2) - 1));
  const [r, g, b] =
    hue < 1
      ? [chroma, x, 0]
      : hue < 2
        ? [x, chroma, 0]
        : hue < 3
          ? [0, chroma, x]
          : hue < 4
            ? [0, x, chroma]
            : hue < 5
              ? [x, 0, chroma]
              : [chroma, 0, x];
  const m = v - chroma;
  return `#${[r, g, b].map((c) => toHexByte(c + m)).join('')}`;
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta + 6) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

/** WCAG 상대 휘도 기준으로 밝은 색인가 */
export function isLightColor(hex: string): boolean {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > LIGHT_LUMINANCE;
}

/** 배경을 깐 글자의 글자 색: 밝은 배경 위는 어둡게, 어두운 배경 위는 밝게 */
export function readableTextOn(background: string, look: { light: string; dark: string }) {
  return isLightColor(background) ? look.dark : look.light;
}

function rgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

function toHexByte(channel: number) {
  return Math.round(Math.min(1, Math.max(0, channel)) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}
