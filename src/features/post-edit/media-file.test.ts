import type { ImagePickerAsset } from 'expo-image-picker';

import { MAX_POST_PHOTO_BYTES, MAX_POST_VIDEO_BYTES, toPickedMedia } from './media-file';

const asset = (over: Partial<ImagePickerAsset>): ImagePickerAsset => ({
  uri: 'file:///tmp/IMG_1.jpg',
  width: 100,
  height: 100,
  type: 'image',
  fileName: 'IMG_1.jpg',
  fileSize: 1000,
  ...over,
});

describe('toPickedMedia', () => {
  test('사진은 확장자로 형식을 정한다', () => {
    expect(toPickedMedia(asset({}))).toEqual({
      ok: true,
      media: {
        type: 'PHOTO',
        uri: 'file:///tmp/IMG_1.jpg',
        fileName: 'IMG_1.jpg',
        contentType: 'image/jpeg',
        contentLength: 1000,
      },
    });
  });

  test('영상은 mp4, mov만 받는다', () => {
    const mov = toPickedMedia(
      asset({ type: 'video', uri: 'file:///tmp/a.MOV', fileName: 'a.MOV', fileSize: 10 }),
    );
    expect(mov).toEqual({
      ok: true,
      media: expect.objectContaining({ type: 'VIDEO', contentType: 'video/quicktime' }),
    });
    expect(
      toPickedMedia(asset({ type: 'video', uri: 'file:///tmp/a.avi', fileName: 'a.avi' })),
    ).toEqual({ ok: false, reason: 'unsupportedType' });
  });

  test('파일 이름이 없으면 경로의 이름을 쓴다', () => {
    const picked = toPickedMedia(asset({ fileName: null, uri: 'file:///tmp/x/B%201.png' }));
    expect(picked).toEqual({
      ok: true,
      media: expect.objectContaining({ fileName: 'B 1.png', contentType: 'image/png' }),
    });
  });

  test('앨범 이름과 실제 파일 확장자가 다르면(HEIC를 JPEG로 받음) 실제 파일 이름을 쓴다', () => {
    const picked = toPickedMedia(asset({ fileName: 'IMG_2.HEIC', uri: 'file:///tmp/IMG_2.jpg' }));
    expect(picked).toEqual({
      ok: true,
      media: expect.objectContaining({ fileName: 'IMG_2.jpg', contentType: 'image/jpeg' }),
    });
  });

  test('사진은 20MB, 영상은 50MB까지', () => {
    expect(toPickedMedia(asset({ fileSize: MAX_POST_PHOTO_BYTES })).ok).toBe(true);
    expect(toPickedMedia(asset({ fileSize: MAX_POST_PHOTO_BYTES + 1 }))).toEqual({
      ok: false,
      reason: 'tooLarge',
    });
    const video = { type: 'video' as const, uri: 'file:///a.mp4', fileName: 'a.mp4' };
    expect(toPickedMedia(asset({ ...video, fileSize: MAX_POST_VIDEO_BYTES })).ok).toBe(true);
    expect(toPickedMedia(asset({ ...video, fileSize: MAX_POST_VIDEO_BYTES + 1 }))).toEqual({
      ok: false,
      reason: 'tooLarge',
    });
  });

  test('형식이 맞지 않거나 크기를 모르면 받지 않는다', () => {
    expect(toPickedMedia(asset({ fileName: 'a.gif', uri: 'file:///a.gif' }))).toEqual({
      ok: false,
      reason: 'unsupportedType',
    });
    expect(toPickedMedia(asset({ fileSize: undefined }))).toEqual({
      ok: false,
      reason: 'unknownSize',
    });
  });
});
