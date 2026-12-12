import { ImageFormat, drawAsImage } from '@shopify/react-native-skia';
import { File } from 'expo-file-system';

import { MAX_POST_PHOTO_BYTES } from '../media-file';
import { INITIAL_EDIT } from './edit-state';
import { renderEditedPhoto } from './render-photo';

jest.mock('@shopify/react-native-skia', () => ({
  drawAsImage: jest.fn(),
  ImageFormat: { JPEG: 3 },
}));
jest.mock('./edited-photo', () => ({ EditedPhoto: () => null }));
const written: { name: string; bytes: Uint8Array }[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: jest.fn().mockImplementation((_dir: string, name: string) => ({
    uri: `file:///cache/${name}`,
    write: jest.fn((bytes: Uint8Array) => {
      written.push({ name, bytes });
      return Promise.resolve();
    }),
  })),
}));

const image = { width: () => 2160, height: () => 1620 } as never;
const input = {
  image,
  state: { ...INITIAL_EDIT, ratio: '1:1' as const },
  fonts: {} as never,
  look: {} as never,
};

beforeEach(() => {
  jest.clearAllMocks();
  written.length = 0;
});

test('틀 비율로 그려 품질 90 JPEG 파일을 만든다', async () => {
  const encodeToBytes = jest.fn(() => new Uint8Array(500));
  jest.mocked(drawAsImage).mockResolvedValueOnce({ encodeToBytes } as never);

  const media = await renderEditedPhoto(input);

  expect(jest.mocked(drawAsImage).mock.calls[0][1]).toEqual({ width: 2160, height: 2160 });
  expect(encodeToBytes).toHaveBeenCalledWith(ImageFormat.JPEG, 90);
  expect(written).toHaveLength(1);
  expect(media).toEqual({
    type: 'PHOTO',
    uri: `file:///cache/${written[0].name}`,
    fileName: written[0].name,
    contentType: 'image/jpeg',
    contentLength: 500,
    previewUri: `file:///cache/${written[0].name}`,
  });
  expect(written[0].name).toMatch(/^edited-.+\.jpg$/);
  expect(File).toHaveBeenCalledWith('file:///cache', written[0].name);
});

test('20MB를 넘으면 품질 75로 한 번 더 만든다', async () => {
  const encodeToBytes = jest
    .fn()
    .mockReturnValueOnce(new Uint8Array(MAX_POST_PHOTO_BYTES + 1))
    .mockReturnValueOnce(new Uint8Array(1000));
  jest.mocked(drawAsImage).mockResolvedValueOnce({ encodeToBytes } as never);

  const media = await renderEditedPhoto(input);

  expect(encodeToBytes).toHaveBeenNthCalledWith(2, ImageFormat.JPEG, 75);
  expect(media.contentLength).toBe(1000);
});

test('그리지 못하면 에러를 던진다', async () => {
  jest.mocked(drawAsImage).mockResolvedValueOnce(null);
  await expect(renderEditedPhoto(input)).rejects.toThrow();
});
