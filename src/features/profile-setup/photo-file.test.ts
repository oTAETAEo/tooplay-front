import type { ImagePickerAsset } from 'expo-image-picker';

import { MAX_PROFILE_IMAGE_BYTES, toPickedPhoto } from './photo-file';

function asset(overrides: Partial<ImagePickerAsset>): ImagePickerAsset {
  return {
    uri: 'file:///cache/ImagePicker/abc.jpg',
    width: 1000,
    height: 1000,
    fileName: 'IMG_0001.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1234,
    ...overrides,
  } as ImagePickerAsset;
}

describe('toPickedPhoto', () => {
  it('파일 이름, 형식, 크기를 업로드용으로 옮긴다', () => {
    expect(toPickedPhoto(asset({}))).toEqual({
      ok: true,
      photo: {
        uri: 'file:///cache/ImagePicker/abc.jpg',
        fileName: 'IMG_0001.jpg',
        contentType: 'image/jpeg',
        contentLength: 1234,
      },
    });
  });

  it('자른 사진은 파일 이름이 원본(HEIC)이어도 실제 파일(uri)의 확장자를 따른다', () => {
    const result = toPickedPhoto(
      asset({ uri: 'file:///cache/cropped-1.jpg', fileName: 'IMG_0002.HEIC', mimeType: undefined }),
    );
    expect(result).toMatchObject({
      ok: true,
      photo: { fileName: 'cropped-1.jpg', contentType: 'image/jpeg' },
    });
  });

  it('형식 정보가 없으면 확장자로 정한다', () => {
    expect(
      toPickedPhoto(asset({ uri: 'file:///a/b.PNG', fileName: null, mimeType: undefined })),
    ).toMatchObject({ ok: true, photo: { fileName: 'b.PNG', contentType: 'image/png' } });
    expect(
      toPickedPhoto(asset({ uri: 'file:///a/b.heic', fileName: null, mimeType: undefined })),
    ).toMatchObject({ ok: true, photo: { contentType: 'image/heic' } });
  });

  it('서버가 받지 않는 형식(gif 등)은 unsupportedType이다', () => {
    expect(
      toPickedPhoto(asset({ uri: 'file:///a/b.gif', fileName: 'b.gif', mimeType: 'image/gif' })),
    ).toEqual({ ok: false, reason: 'unsupportedType' });
  });

  it('20MB를 넘으면 tooLarge다(서버 image-max-bytes)', () => {
    expect(MAX_PROFILE_IMAGE_BYTES).toBe(20 * 1024 * 1024);
    expect(toPickedPhoto(asset({ fileSize: MAX_PROFILE_IMAGE_BYTES }))).toMatchObject({ ok: true });
    expect(toPickedPhoto(asset({ fileSize: MAX_PROFILE_IMAGE_BYTES + 1 }))).toEqual({
      ok: false,
      reason: 'tooLarge',
    });
  });

  it('크기를 모르면(0, 없음) 업로드할 수 없어 unknownSize다', () => {
    expect(toPickedPhoto(asset({ fileSize: undefined }))).toEqual({
      ok: false,
      reason: 'unknownSize',
    });
    expect(toPickedPhoto(asset({ fileSize: 0 }))).toEqual({ ok: false, reason: 'unknownSize' });
  });
});
