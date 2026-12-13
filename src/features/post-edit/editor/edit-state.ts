/** 사진 한 장의 편집 상태. 화면 미리보기와 파일 만들기가 같은 상태를 같은 그리기로 그린다. */

export type AspectRatio = 'original' | '1:1' | '4:5' | '16:9';
/** 피드가 정사각형이라 1:1을 원본 다음에 둔다. */
export const ASPECT_RATIOS: AspectRatio[] = ['original', '1:1', '4:5', '16:9'];

export type AdjustKey = 'lux' | 'brightness' | 'contrast' | 'saturation' | 'warmth';
export const ADJUST_KEYS: AdjustKey[] = ['lux', 'brightness', 'contrast', 'saturation', 'warmth'];

export type FilterName =
  'normal' | 'fade' | 'fadeWarm' | 'fadeCool' | 'mono' | 'vivid' | 'warm' | 'cool';
export const FILTERS: FilterName[] = [
  'normal',
  'fade',
  'fadeWarm',
  'fadeCool',
  'mono',
  'vivid',
  'warm',
  'cool',
];

/** 텍스트 도구 색 줄(녹화 순서). 고른 색은 '#RRGGBB'로 글자 스타일에 들고, 막대로 바꿀 수 있다 */
export type TextSwatch =
  'white' | 'black' | 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'pink' | 'purple';
export const TEXT_SWATCHES: TextSwatch[] = [
  'white',
  'black',
  'blue',
  'green',
  'yellow',
  'orange',
  'red',
  'pink',
  'purple',
];

/** 텍스트 도구 글꼴(text-fonts.ts가 기기마다 실제 글꼴로 바꾼다) */
export type TextFont =
  'classic' | 'light' | 'modern' | 'serif' | 'signature' | 'typewriter' | 'poster' | 'marker';
export const TEXT_FONTS: TextFont[] = [
  'classic',
  'light',
  'modern',
  'serif',
  'signature',
  'typewriter',
  'poster',
  'marker',
];

export type TextAlign = 'left' | 'center' | 'right';
/** 녹화의 정렬 버튼은 왼쪽 → 오른쪽 → 가운데 순서로 돈다 */
const ALIGN_ORDER: TextAlign[] = ['left', 'right', 'center'];
export function nextTextAlign(align: TextAlign): TextAlign {
  return ALIGN_ORDER[(ALIGN_ORDER.indexOf(align) + 1) % ALIGN_ORDER.length];
}

/** 글자 크기 배율(1이면 틀 너비의 8%). 왼쪽 세로 막대가 이 범위를 오간다 */
export const TEXT_SIZE_MIN = 0.5;
export const TEXT_SIZE_MAX = 3;
export function clampTextSize(size: number): number {
  return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, size));
}

export type TextStyle = {
  /** '#RRGGBB'. 배경을 켜면 배경 색이 되고 글자는 읽히는 색(흰색이나 검정)이 된다 */
  color: string;
  font: TextFont;
  align: TextAlign;
  background: boolean;
  size: number;
};

export function defaultTextStyle(white: string): TextStyle {
  return { color: white, font: 'classic', align: 'left', background: false, size: 1 };
}

export type StickerStyle = 'card' | 'route' | 'distance';

/** x, y는 틀 안 위치 비율(0~1, 가운데 0.5). scale은 기본 크기 배율, rotation은 라디안. */
export type LayerTransform = { x: number; y: number; scale: number; rotation: number };

export type TextLayer = {
  id: string;
  kind: 'text';
  text: string;
  style: TextStyle;
  transform: LayerTransform;
};

export type StickerLayer = {
  id: string;
  kind: 'sticker';
  style: StickerStyle;
  transform: LayerTransform;
};

export type EditLayer = TextLayer | StickerLayer;

/**
 * crop.scale은 틀을 꽉 채우는 최소 배율에 곱하는 확대(1 이상),
 * crop.x, y는 사진 가운데를 틀 가운데에서 옮긴 거리(틀 너비·높이 비율).
 */
export type EditCrop = { x: number; y: number; scale: number };

export type EditState = {
  ratio: AspectRatio;
  crop: EditCrop;
  rotate90: 0 | 1 | 2 | 3;
  /** 기울기, 도(±45). */
  straighten: number;
  adjust: Record<AdjustKey, number>;
  filter: FilterName;
  layers: EditLayer[];
};

export const INITIAL_CROP: EditCrop = { x: 0, y: 0, scale: 1 };

export const INITIAL_EDIT: EditState = {
  ratio: 'original',
  crop: INITIAL_CROP,
  rotate90: 0,
  straighten: 0,
  adjust: { lux: 0, brightness: 0, contrast: 0, saturation: 0, warmth: 0 },
  filter: 'normal',
  layers: [],
};

export function isEdited(state: EditState): boolean {
  return (
    state.ratio !== 'original' ||
    state.crop.x !== 0 ||
    state.crop.y !== 0 ||
    state.crop.scale !== 1 ||
    state.rotate90 !== 0 ||
    state.straighten !== 0 ||
    state.filter !== 'normal' ||
    state.layers.length > 0 ||
    ADJUST_KEYS.some((key) => state.adjust[key] !== 0)
  );
}
