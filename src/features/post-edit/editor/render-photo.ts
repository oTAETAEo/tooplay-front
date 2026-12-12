import { ImageFormat, drawAsImage, type SkImage } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import { createElement } from 'react';

import { MAX_POST_PHOTO_BYTES } from '../media-file';
import type { PickedMedia } from '../types';
import type { EditState } from './edit-state';
import { EditedPhoto, type EditorFonts, type EditorLook } from './edited-photo';
import { frameSize, outputSize } from './geometry';
import type { StickerContent } from './sticker-text';

/** 결과 JPEG 품질(설계 문서). 20MB를 넘으면 한 번 더 낮춘다 */
const QUALITY = 90;
const FALLBACK_QUALITY = 75;
/** 비율 틀 모양만 구할 때 쓰는 큰 상자 */
const RATIO_BOX = { width: 10000, height: 10000 };

export type RenderInput = {
  /** 작업본(긴 변 2160 이하, 바로 선 방향) */
  image: SkImage;
  state: EditState;
  fonts: EditorFonts;
  look: EditorLook;
  sticker?: StickerContent | null;
};

/** 편집한 사진을 화면과 같은 그리기로 원본 해상도에 다시 그려 JPEG 파일(캐시 폴더)로 만든다. */
export async function renderEditedPhoto({ image, state, fonts, look, sticker }: RenderInput) {
  const imageSize = { width: image.width(), height: image.height() };
  const shape = frameSize(state.ratio, imageSize, RATIO_BOX, state.rotate90);
  const size = outputSize(shape, Math.max(imageSize.width, imageSize.height));
  const drawn = await drawAsImage(
    createElement(EditedPhoto, { image, state, frame: size, fonts, look, sticker }),
    size,
  );
  if (!drawn) throw new Error('Could not draw the edited photo');

  let bytes = drawn.encodeToBytes(ImageFormat.JPEG, QUALITY);
  if (bytes.length > MAX_POST_PHOTO_BYTES)
    bytes = drawn.encodeToBytes(ImageFormat.JPEG, FALLBACK_QUALITY);

  const fileName = `edited-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const file = new File(Paths.cache, fileName);
  await file.write(bytes);
  const media: PickedMedia = {
    type: 'PHOTO',
    uri: file.uri,
    fileName,
    contentType: 'image/jpeg',
    contentLength: bytes.length,
    previewUri: file.uri,
  };
  return media;
}
