import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { loadWorkingImage } from './skia-photo';

jest.mock('@shopify/react-native-skia', () => ({ Skia: {} }));
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: 'jpeg' },
}));

function fakeContext(width: number, height: number) {
  const saved = { uri: 'file:///cache/working.jpg', width, height };
  const ref = { width, height, saveAsync: jest.fn().mockResolvedValue(saved) };
  const context: { resize: jest.Mock; renderAsync: jest.Mock } = {
    resize: jest.fn(),
    renderAsync: jest.fn().mockResolvedValue(ref),
  };
  context.resize.mockReturnValue(context);
  return { context, ref };
}

test('긴 변이 2160보다 크면 줄여서 JPEG로 저장한다', async () => {
  const first = fakeContext(4032, 3024);
  const second = fakeContext(2160, 1620);
  jest
    .mocked(ImageManipulator.manipulate)
    .mockReturnValueOnce(first.context as never)
    .mockReturnValueOnce(second.context as never);

  const result = await loadWorkingImage('file:///DCIM/a.heic');

  expect(second.context.resize).toHaveBeenCalledWith({ width: 2160 });
  expect(second.ref.saveAsync).toHaveBeenCalledWith({ format: SaveFormat.JPEG, compress: 1 });
  expect(result).toEqual({ uri: 'file:///cache/working.jpg', width: 2160, height: 1620 });
});

test('세로 사진은 높이를 2160으로 줄인다', async () => {
  const first = fakeContext(3024, 4032);
  const second = fakeContext(1620, 2160);
  jest
    .mocked(ImageManipulator.manipulate)
    .mockReturnValueOnce(first.context as never)
    .mockReturnValueOnce(second.context as never);

  await loadWorkingImage('file:///DCIM/a.heic');

  expect(second.context.resize).toHaveBeenCalledWith({ height: 2160 });
});

test('작은 사진은 줄이지 않고 방향만 맞춰 JPEG로 저장한다', async () => {
  const only = fakeContext(1000, 800);
  jest.mocked(ImageManipulator.manipulate).mockReturnValueOnce(only.context as never);

  const result = await loadWorkingImage('file:///DCIM/a.png');

  expect(only.context.resize).not.toHaveBeenCalled();
  expect(only.ref.saveAsync).toHaveBeenCalledWith({ format: SaveFormat.JPEG, compress: 1 });
  expect(result.width).toBe(1000);
});
