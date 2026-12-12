import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { loadWorkingImage } from './skia-photo';

jest.mock('@shopify/react-native-skia', () => ({ Skia: {} }));
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: 'jpeg' },
}));

function fakeContext(width: number, height: number) {
  const saved = { uri: 'file:///cache/working.jpg', width, height };
  const ref = { width, height, saveAsync: jest.fn().mockResolvedValue(saved), release: jest.fn() };
  const context = {
    resize: jest.fn(),
    renderAsync: jest.fn().mockResolvedValue(ref),
    release: jest.fn(),
  };
  return { context, ref };
}

test('원본을 한 번만, 긴 변 2160 이하로 줄여 읽고 JPEG로 저장한다', async () => {
  const only = fakeContext(2160, 1620);
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(only.context as never);

  const result = await loadWorkingImage('file:///DCIM/a.heic');

  // 줄여서 읽어야 원본 크기 비트맵을 만들지 않는다(4800만 화소면 약 192MB)
  expect(ImageManipulator.manipulate).toHaveBeenCalledTimes(1);
  expect(ImageManipulator.manipulate).toHaveBeenCalledWith('file:///DCIM/a.heic', {
    maxWidth: 2160,
    maxHeight: 2160,
  });
  expect(only.context.resize).not.toHaveBeenCalled();
  expect(only.ref.saveAsync).toHaveBeenCalledWith({ format: SaveFormat.JPEG, compress: 1 });
  expect(result).toEqual({ uri: 'file:///cache/working.jpg', width: 2160, height: 1620 });
});

test('저장한 뒤 네이티브 이미지를 놓아 준다', async () => {
  const only = fakeContext(1000, 800);
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(only.context as never);

  await loadWorkingImage('file:///DCIM/a.png');

  expect(only.ref.release).toHaveBeenCalled();
  expect(only.context.release).toHaveBeenCalled();
});

test('저장에 실패해도 놓아 준다', async () => {
  const only = fakeContext(1000, 800);
  only.ref.saveAsync.mockRejectedValue(new Error('disk full'));
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(only.context as never);

  await expect(loadWorkingImage('file:///DCIM/a.png')).rejects.toThrow('disk full');
  expect(only.ref.release).toHaveBeenCalled();
  expect(only.context.release).toHaveBeenCalled();
});
