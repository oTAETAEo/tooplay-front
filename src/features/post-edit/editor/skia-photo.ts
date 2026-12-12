import { Skia, type SkImage } from '@shopify/react-native-skia';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { MAX_OUTPUT_EDGE } from './geometry';

export type WorkingImage = { uri: string; width: number; height: number };

/**
 * 편집에 쓸 작업본. 사진을 바로 선 방향(EXIF)으로 돌리고, HEIC도 Skia가 읽을 수 있게 JPEG로 바꾸고,
 * 긴 변을 2160 이하로 줄인다(메모리, 결과 사진 크기와 같다). 원본 파일은 바꾸지 않는다.
 */
export async function loadWorkingImage(uri: string): Promise<WorkingImage> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  if (Math.max(original.width, original.height) <= MAX_OUTPUT_EDGE) return save(original);
  const context = ImageManipulator.manipulate(uri);
  const resized =
    original.width >= original.height
      ? context.resize({ width: MAX_OUTPUT_EDGE })
      : context.resize({ height: MAX_OUTPUT_EDGE });
  return save(await resized.renderAsync());
}

async function save(ref: { saveAsync: ImageRefSave }): Promise<WorkingImage> {
  const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

type ImageRefSave = (options: {
  format: SaveFormat;
  compress: number;
}) => Promise<{ uri: string; width: number; height: number }>;

/** 작업본 파일을 Skia 이미지로 읽는다(다음을 눌러 결과 파일을 만들 때). */
export async function readSkiaImage(uri: string): Promise<SkImage> {
  const data = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error(`Could not decode ${uri}`);
  return image;
}
