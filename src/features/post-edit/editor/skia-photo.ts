import { Skia, type SkImage } from '@shopify/react-native-skia';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { MAX_OUTPUT_EDGE } from './geometry';

export type WorkingImage = { uri: string; width: number; height: number };

/**
 * 편집에 쓸 작업본. 사진을 바로 선 방향(EXIF)으로 돌리고, HEIC도 Skia가 읽을 수 있게 JPEG로 바꾸고,
 * 긴 변을 2160 이하로 줄인다(메모리, 결과 사진 크기와 같다). 원본 파일은 바꾸지 않는다.
 * 읽을 때부터 줄여서(maxWidth/maxHeight) 원본 크기 비트맵을 만들지 않고, 다 쓴 네이티브 이미지는 바로 놓아 준다.
 */
export async function loadWorkingImage(uri: string): Promise<WorkingImage> {
  const context = ImageManipulator.manipulate(uri, {
    maxWidth: MAX_OUTPUT_EDGE,
    maxHeight: MAX_OUTPUT_EDGE,
  });
  try {
    const ref = await context.renderAsync();
    try {
      const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
      return { uri: saved.uri, width: saved.width, height: saved.height };
    } finally {
      ref.release();
    }
  } finally {
    context.release();
  }
}

/** 작업본 파일을 Skia 이미지로 읽는다(다음을 눌러 결과 파일을 만들 때). */
export async function readSkiaImage(uri: string): Promise<SkImage> {
  const data = await Skia.Data.fromURI(uri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error(`Could not decode ${uri}`);
  return image;
}
