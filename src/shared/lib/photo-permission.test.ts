import * as ImagePicker from 'expo-image-picker';

import { ensurePhotoLibraryPermission } from './photo-permission';

jest.mock('expo-image-picker', () => ({
  getMediaLibraryPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
}));

const getPermission = jest.mocked(ImagePicker.getMediaLibraryPermissionsAsync);
const requestPermission = jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync);

type Response = Awaited<ReturnType<typeof ImagePicker.getMediaLibraryPermissionsAsync>>;

function response(granted: boolean, canAskAgain: boolean): Response {
  return {
    granted,
    canAskAgain,
    status: granted ? 'granted' : canAskAgain ? 'undetermined' : 'denied',
    expires: 'never',
  } as Response;
}

describe('ensurePhotoLibraryPermission', () => {
  beforeEach(() => jest.clearAllMocks());

  it('이미 허용했으면 다시 묻지 않고 granted다', async () => {
    getPermission.mockResolvedValue(response(true, true));

    await expect(ensurePhotoLibraryPermission()).resolves.toBe('granted');
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('아직 묻지 않았으면 물어보고, 허용하면 granted다', async () => {
    getPermission.mockResolvedValue(response(false, true));
    requestPermission.mockResolvedValue(response(true, true));

    await expect(ensurePhotoLibraryPermission()).resolves.toBe('granted');
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });

  it('물어봤는데 거절했지만 다음에 또 물을 수 있으면 denied다', async () => {
    getPermission.mockResolvedValue(response(false, true));
    requestPermission.mockResolvedValue(response(false, true));

    await expect(ensurePhotoLibraryPermission()).resolves.toBe('denied');
  });

  it('방금 시스템 창에서 거절했으면 다시 물을 수 없게 됐어도 denied다(바로 설정 창을 띄우지 않는다)', async () => {
    // iOS는 한 번 거절하면 바로 canAskAgain이 false가 된다
    getPermission.mockResolvedValue(response(false, true));
    requestPermission.mockResolvedValue(response(false, false));

    await expect(ensurePhotoLibraryPermission()).resolves.toBe('denied');
  });

  it('예전에 거절해서 다시 물을 수 없으면 묻지 않고 blocked다(설정으로 안내)', async () => {
    getPermission.mockResolvedValue(response(false, false));

    await expect(ensurePhotoLibraryPermission()).resolves.toBe('blocked');
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('일부 사진만 허용(iOS 14+, Android 14+)해도 고를 수 있으니 granted다', async () => {
    getPermission.mockResolvedValue({ ...response(true, true), accessPrivileges: 'limited' });

    await expect(ensurePhotoLibraryPermission()).resolves.toBe('granted');
  });
});
