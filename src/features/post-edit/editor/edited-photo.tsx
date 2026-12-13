import {
  ColorMatrix,
  Group,
  Image,
  Paragraph,
  RoundedRect,
  rect,
  type SkImage,
} from '@shopify/react-native-skia';

import { buildColorMatrix } from './color-matrix';
import type { EditState, TextLayer } from './edit-state';
import { photoTransform, type Size } from './geometry';
import type { StickerContent } from './sticker-text';
import { buildTextBlock, type EditorFonts, type TextInk } from './text-paragraph';
import { WorkoutSticker } from './workout-sticker';

export type { EditorFonts } from './text-paragraph';

/** 그림에 쓸 색. 오프스크린 그리기는 앱 테마 컨텍스트 밖이라 색을 값으로 넘긴다. */
export type EditorLook = {
  /** 배경을 깐 글자의 글자 색(어두운 배경 위 밝은 색, 밝은 배경 위 어두운 색) */
  textInk: TextInk;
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
  const block = buildTextBlock(layer.text, layer.style, frame.width, fonts, look.textInk);
  return (
    <Group
      transform={[
        { translateX: layer.transform.x * frame.width },
        { translateY: layer.transform.y * frame.height },
        { rotate: layer.transform.rotation },
        { scale: layer.transform.scale },
      ]}
    >
      {block.backgrounds.map((box, index) => (
        <RoundedRect key={index} {...box} color={layer.style.color} />
      ))}
      <Paragraph paragraph={block.paragraph} x={block.x} y={block.y} width={block.textWidth} />
    </Group>
  );
}

/** 텍스트 레이어의 틀 픽셀 크기(확대 전, 제스처 영역을 맞출 때). */
export function textLayerBox(
  layer: TextLayer,
  frame: Size,
  fonts: EditorFonts,
  look: EditorLook,
): Size {
  const block = buildTextBlock(layer.text, layer.style, frame.width, fonts, look.textInk);
  return { width: block.width, height: block.height };
}
