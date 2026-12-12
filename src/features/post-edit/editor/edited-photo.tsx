import {
  ColorMatrix,
  Group,
  Image,
  Skia,
  Text,
  rect,
  type SkImage,
  type SkTypeface,
} from '@shopify/react-native-skia';

import { buildColorMatrix } from './color-matrix';
import type { EditState, TextColor, TextLayer } from './edit-state';
import { photoTransform, type Size } from './geometry';
import type { StickerContent } from './sticker-text';
import { WorkoutSticker } from './workout-sticker';

/** 글자 기본 크기: 틀 너비의 8%(360 너비 틀에서 약 29) */
export const TEXT_SIZE_RATIO = 0.08;
const LINE_HEIGHT = 1.25;

export type EditorFonts = { regular: SkTypeface; bold: SkTypeface };

/** 그림에 쓸 색. 오프스크린 그리기는 앱 테마 컨텍스트 밖이라 색을 값으로 넘긴다. */
export type EditorLook = {
  textColors: Record<TextColor, string>;
  stickerText: string;
  stickerShadow: string;
};

type EditedPhotoProps = {
  image: SkImage;
  state: EditState;
  /** 그릴 틀 크기(화면 캔버스 또는 결과 파일 픽셀) */
  frame: Size;
  fonts: EditorFonts;
  look: EditorLook;
  /** 텍스트를 고치는 동안 캔버스에서 그 글자만 숨긴다 */
  hiddenLayerId?: string | null;
  /** 운동 기록 스티커 내용. 없으면 스티커를 그리지 않는다 */
  sticker?: StickerContent | null;
};

/**
 * 편집한 사진 한 장(Skia 요소). 화면 캔버스와 결과 파일(drawAsImage)이 같은 컴포넌트로 그린다.
 * 위치와 크기는 모두 틀 크기에 대한 비율이라 해상도와 상관없이 같은 그림이 나온다.
 */
export function EditedPhoto({
  image,
  state,
  frame,
  fonts,
  look,
  hiddenLayerId,
  sticker,
}: EditedPhotoProps) {
  const imageSize = { width: image.width(), height: image.height() };
  const t = photoTransform(imageSize, state, frame);
  const matrix = buildColorMatrix(state.adjust, state.filter);

  return (
    <Group clip={rect(0, 0, frame.width, frame.height)}>
      <Group
        transform={[
          { translateX: t.centerX },
          { translateY: t.centerY },
          { rotate: t.rotation },
          { scale: t.scale },
          { translateX: -imageSize.width / 2 },
          { translateY: -imageSize.height / 2 },
        ]}
      >
        <Image
          image={image}
          x={0}
          y={0}
          width={imageSize.width}
          height={imageSize.height}
          fit="fill"
        >
          <ColorMatrix matrix={matrix} />
        </Image>
      </Group>
      {state.layers.map((layer) => {
        if (layer.id === hiddenLayerId) return null;
        if (layer.kind === 'text') {
          return (
            <TextLayerView key={layer.id} layer={layer} frame={frame} fonts={fonts} look={look} />
          );
        }
        if (!sticker) return null;
        return (
          <Group
            key={layer.id}
            transform={[
              { translateX: layer.transform.x * frame.width },
              { translateY: layer.transform.y * frame.height },
              { rotate: layer.transform.rotation },
              { scale: layer.transform.scale },
            ]}
          >
            <WorkoutSticker
              style={layer.style}
              content={sticker}
              frameWidth={frame.width}
              fonts={fonts}
              look={look}
            />
          </Group>
        );
      })}
    </Group>
  );
}

function TextLayerView({
  layer,
  frame,
  fonts,
  look,
}: {
  layer: TextLayer;
  frame: Size;
  fonts: EditorFonts;
  look: EditorLook;
}) {
  const size = frame.width * TEXT_SIZE_RATIO * layer.transform.scale;
  const font = Skia.Font(fonts.bold, size);
  const lines = layer.text.split('\n');
  const lineHeight = size * LINE_HEIGHT;
  const top = -(lines.length * lineHeight) / 2;
  return (
    <Group
      transform={[
        { translateX: layer.transform.x * frame.width },
        { translateY: layer.transform.y * frame.height },
        { rotate: layer.transform.rotation },
      ]}
    >
      {lines.map((line, index) => (
        <Text
          key={index}
          font={font}
          text={line}
          x={-font.measureText(line).width / 2}
          y={top + lineHeight * index + size}
          color={look.textColors[layer.color]}
        />
      ))}
    </Group>
  );
}

/** 텍스트 레이어의 틀 픽셀 크기(제스처 영역을 맞출 때). */
export function textLayerBox(layer: TextLayer, frame: Size, fonts: EditorFonts): Size {
  const size = frame.width * TEXT_SIZE_RATIO * layer.transform.scale;
  const font = Skia.Font(fonts.bold, size);
  const lines = layer.text.split('\n');
  const width = Math.max(...lines.map((line) => font.measureText(line).width));
  return { width, height: lines.length * size * LINE_HEIGHT };
}
