import {
  getAlbumsAsync,
  getAssetInfoAsync,
  getAssetsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-media-library/legacy';

import {
  ensureLibraryAccess,
  formatClipDuration,
  getLibraryAlbums,
  getLibraryPage,
  resolveLibraryAsset,
} from './media-library';

jest.mock('expo-media-library/legacy', () => ({
  getAssetsAsync: jest.fn(),
  getAlbumsAsync: jest.fn(),
  getAssetInfoAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  presentPermissionsPickerAsync: jest.fn(),
  addListener: jest.fn(),
}));

const permission = (over: object) =>
  ({
    granted: false,
    canAskAgain: true,
    status: 'undetermined',
    expires: 'never',
    ...over,
  }) as never;

beforeEach(() => jest.clearAllMocks());

describe('getLibraryPage', () => {
  test('사진과 영상을 최신순으로 60개씩, 앨범과 다음 페이지 커서를 넘겨 읽는다', async () => {
    jest.mocked(getAssetsAsync).mockResolvedValueOnce({
      assets: [
        { id: 'a', uri: 'ph://a', mediaType: 'photo', duration: 0, creationTime: 1700000000000 },
        { id: 'b', uri: 'ph://b', mediaType: 'video', duration: 15.4, creationTime: 1600000000000 },
      ],
      endCursor: 'b',
      hasNextPage: true,
      totalCount: 100,
    } as never);

    const page = await getLibraryPage('album-1', 'cursor');

    expect(getAssetsAsync).toHaveBeenCalledWith({
      first: 60,
      after: 'cursor',
      album: 'album-1',
      mediaType: ['photo', 'video'],
      sortBy: [['creationTime', false]],
    });
    expect(page).toEqual({
      assets: [
        { id: 'a', uri: 'ph://a', type: 'image', duration: 0, creationTime: 1700000000000 },
        { id: 'b', uri: 'ph://b', type: 'video', duration: 15.4, creationTime: 1600000000000 },
      ],
      endCursor: 'b',
      hasNextPage: true,
    });
  });
});

test('앨범은 비어 있지 않은 것만, 스마트 앨범을 포함해 읽는다', async () => {
  jest.mocked(getAlbumsAsync).mockResolvedValueOnce([
    { id: '1', title: '즐겨찾기', assetCount: 3 },
    { id: '2', title: '빈 앨범', assetCount: 0 },
  ] as never);

  expect(await getLibraryAlbums()).toEqual([{ id: '1', title: '즐겨찾기', count: 3 }]);
  expect(getAlbumsAsync).toHaveBeenCalledWith({ includeSmartAlbums: true });
});

test('고른 칸은 iCloud에서 내려받아 실제 파일 경로(뒤의 #… 뗌)와 이름을 돌려준다', async () => {
  jest.mocked(getAssetInfoAsync).mockResolvedValueOnce({
    uri: 'ph://a',
    localUri: 'file:///Photos/IMG_1.JPG#YnBsaXN0',
    filename: 'IMG_1.JPG',
  } as never);

  const file = await resolveLibraryAsset({
    id: 'a',
    uri: 'ph://a',
    type: 'image',
    duration: 0,
    creationTime: 0,
  });

  expect(getAssetInfoAsync).toHaveBeenCalledWith('a', { shouldDownloadFromNetwork: true });
  expect(file).toEqual({ uri: 'file:///Photos/IMG_1.JPG', fileName: 'IMG_1.JPG', type: 'image' });
});

test('기기에서 파일을 꺼내지 못하면(localUri 없음) uri는 null', async () => {
  jest
    .mocked(getAssetInfoAsync)
    .mockResolvedValueOnce({ uri: 'ph://a', filename: 'IMG_2.MOV' } as never);

  const file = await resolveLibraryAsset({
    id: 'a',
    uri: 'ph://a',
    type: 'video',
    duration: 3,
    creationTime: 0,
  });

  expect(file.uri).toBeNull();
});

describe('ensureLibraryAccess', () => {
  test('이미 허용했으면 묻지 않고, 일부만 허용했으면 limited', async () => {
    jest
      .mocked(getPermissionsAsync)
      .mockResolvedValueOnce(permission({ granted: true, accessPrivileges: 'limited' }));
    expect(await ensureLibraryAccess()).toBe('limited');
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  test('아직 묻지 않았으면 사진·영상 권한을 묻는다', async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValueOnce(permission({}));
    jest
      .mocked(requestPermissionsAsync)
      .mockResolvedValueOnce(permission({ granted: true, accessPrivileges: 'all' }));
    expect(await ensureLibraryAccess()).toBe('all');
    expect(requestPermissionsAsync).toHaveBeenCalledWith(false, ['photo', 'video']);
  });

  test('방금 거절하면 denied, 다시 물을 수 없으면 blocked', async () => {
    jest.mocked(getPermissionsAsync).mockResolvedValueOnce(permission({}));
    jest.mocked(requestPermissionsAsync).mockResolvedValueOnce(permission({}));
    expect(await ensureLibraryAccess()).toBe('denied');

    jest.mocked(getPermissionsAsync).mockResolvedValueOnce(permission({ canAskAgain: false }));
    expect(await ensureLibraryAccess()).toBe('blocked');
  });
});

test('영상 길이는 분:초', () => {
  expect(formatClipDuration(5.4)).toBe('0:05');
  expect(formatClipDuration(723)).toBe('12:03');
});
