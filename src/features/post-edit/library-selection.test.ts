import { readLocalFileSize } from '@/shared/api/upload';

import {
  collapseToPreview,
  pickLibraryMedia,
  toggleLibrarySelection,
  type LibrarySelection,
} from './library-selection';
import { MAX_POST_VIDEO_BYTES } from './media-file';
import { resolveLibraryAsset, type LibraryAsset } from './media-library';

jest.mock('./media-library', () => ({ resolveLibraryAsset: jest.fn() }));
jest.mock('@/shared/api/upload', () => ({ readLocalFileSize: jest.fn() }));

const a: LibraryAsset = { id: 'a', uri: 'ph://a', type: 'image', duration: 0, creationTime: 0 };
const b: LibraryAsset = { id: 'b', uri: 'ph://b', type: 'video', duration: 12, creationTime: 0 };
const c: LibraryAsset = { id: 'c', uri: 'ph://c', type: 'image', duration: 0, creationTime: 0 };
const empty: LibrarySelection = { selected: [], previewId: null };

describe('한 장 고르기', () => {
  test('칸을 누르면 그 한 장만 고르고 미리보기로 보인다', () => {
    const one = toggleLibrarySelection(empty, a, 4, false).selection;
    expect(toggleLibrarySelection(one, b, 4, false)).toEqual({
      selection: { selected: [b], previewId: 'b' },
      limitReached: false,
    });
  });

  test('고른 칸을 다시 눌러도 빼지 않는다', () => {
    const one = toggleLibrarySelection(empty, a, 4, false).selection;
    expect(toggleLibrarySelection(one, a, 4, false).selection).toEqual(one);
  });

  test('여러 장에서 한 장으로 바꾸면 미리보기 한 장만 남는다', () => {
    expect(collapseToPreview({ selected: [a, b, c], previewId: 'b' })).toEqual({
      selected: [b],
      previewId: 'b',
    });
    expect(collapseToPreview(empty)).toEqual(empty);
  });
});

describe('toggleLibrarySelection', () => {
  test('고르지 않은 칸을 누르면 순서 끝에 넣고 미리보기로 보인다', () => {
    const one = toggleLibrarySelection(empty, a, 2, true);
    const two = toggleLibrarySelection(one.selection, b, 2, true);
    expect(two).toEqual({ selection: { selected: [a, b], previewId: 'b' }, limitReached: false });
  });

  test('고른 칸이 미리보기가 아니면 미리보기만 바꾸고, 미리보기 중이면 뺀다(남은 마지막 칸을 미리보기로)', () => {
    const state: LibrarySelection = { selected: [a, b], previewId: 'b' };
    const previewed = toggleLibrarySelection(state, a, 2, true).selection;
    expect(previewed).toEqual({ selected: [a, b], previewId: 'a' });

    const removed = toggleLibrarySelection(previewed, a, 2, true).selection;
    expect(removed).toEqual({ selected: [b], previewId: 'b' });

    expect(toggleLibrarySelection(removed, b, 2, true).selection).toEqual(empty);
  });

  test('남은 칸이 다 차면 더 고르지 않고 알린다', () => {
    const state: LibrarySelection = { selected: [a, b], previewId: 'b' };
    expect(toggleLibrarySelection(state, c, 2, true)).toEqual({
      selection: state,
      limitReached: true,
    });
  });
});

describe('pickLibraryMedia', () => {
  test('고른 순서대로 실제 파일을 꺼내 크기와 형식을 확인하고, 맞지 않는 것은 빼고 첫 이유를 돌려준다', async () => {
    jest
      .mocked(resolveLibraryAsset)
      .mockImplementation(async (asset) =>
        asset.id === 'a'
          ? { uri: 'file:///DCIM/IMG_1.HEIC', fileName: 'IMG_1.HEIC', type: 'image' }
          : asset.id === 'b'
            ? { uri: 'file:///DCIM/IMG_2.MOV', fileName: 'IMG_2.MOV', type: 'video' }
            : { uri: null, fileName: 'IMG_3.JPG', type: 'image' },
      );
    jest
      .mocked(readLocalFileSize)
      .mockImplementation(async (uri) => (uri.endsWith('MOV') ? MAX_POST_VIDEO_BYTES + 1 : 2048));

    const result = await pickLibraryMedia([c, a, b]);

    expect(result).toEqual({
      picked: [
        {
          type: 'PHOTO',
          uri: 'file:///DCIM/IMG_1.HEIC',
          fileName: 'IMG_1.HEIC',
          contentType: 'image/heic',
          contentLength: 2048,
          previewUri: 'ph://a',
        },
      ],
      accepted: [a],
      rejected: 'unknownSize',
    });
  });

  test('크기를 읽지 못하면 unknownSize', async () => {
    jest.mocked(resolveLibraryAsset).mockResolvedValueOnce({
      uri: 'file:///DCIM/IMG_1.JPG',
      fileName: 'IMG_1.JPG',
      type: 'image',
    });
    jest.mocked(readLocalFileSize).mockRejectedValueOnce(new Error('read failed'));

    expect(await pickLibraryMedia([a])).toEqual({
      picked: [],
      accepted: [],
      rejected: 'unknownSize',
    });
  });

  test('꺼내다 실패하면(iCloud 내려받기 실패 등) 그 칸만 빼고 unknownSize', async () => {
    jest.mocked(resolveLibraryAsset).mockRejectedValueOnce(new Error('network'));
    expect(await pickLibraryMedia([a])).toEqual({
      picked: [],
      accepted: [],
      rejected: 'unknownSize',
    });
  });
});
