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

export type TextColor = 'white' | 'black' | 'accent' | 'yellow' | 'green' | 'blue';
export const TEXT_COLORS: TextColor[] = ['white', 'black', 'accent', 'yellow', 'green', 'blue'];

export type StickerStyle = 'card' | 'route' | 'distance';

/** x, y는 틀 안 위치 비율(0~1, 가운데 0.5). scale은 기본 크기 배율, rotation은 라디안. */
export type LayerTransform = { x: number; y: number; scale: number; rotation: number };

export type TextLayer = {
  id: string;
  kind: 'text';
  text: string;
  color: TextColor;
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
