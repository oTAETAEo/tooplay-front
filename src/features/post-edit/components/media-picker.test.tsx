import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { readLocalFileSize } from '@/shared/api/upload';
import { setupI18n } from '@/shared/i18n';

import {
  ensureLibraryAccess,
  getLibraryAlbums,
  getLibraryPage,
  openLibrarySelection,
  resolveLibraryAsset,
  type LibraryAsset,
} from '../media-library';
import { MediaPicker } from './media-picker';

jest.mock('../media-library', () => ({
  ...jest.requireActual('../media-library'),
  ensureLibraryAccess: jest.fn(),
  getLibraryPage: jest.fn(),
  getLibraryAlbums: jest.fn(),
  resolveLibraryAsset: jest.fn(),
  subscribeLibraryChanges: jest.fn(() => () => {}),
  openLibrarySelection: jest.fn(),
}));
jest.mock('@/shared/api/upload', () => ({ readLocalFileSize: jest.fn() }));

const photo = (id: string): LibraryAsset => ({ id, uri: `ph://${id}`, type: 'image', duration: 0 });
const video: LibraryAsset = { id: 'v', uri: 'ph://v', type: 'video', duration: 15 };

const clients: QueryClient[] = [];
function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const onClose = jest.fn();
const onPicked = jest.fn();
async function renderPicker(remaining = 4) {
  await render(
    <MediaPicker visible remaining={remaining} onClose={onClose} onPicked={onPicked} />,
    { wrapper: Providers },
  );
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(ensureLibraryAccess).mockResolvedValue('all');
  jest.mocked(getLibraryAlbums).mockResolvedValue([{ id: 'fav', title: '즐겨찾기', count: 3 }]);
  jest.mocked(getLibraryPage).mockResolvedValue({
    assets: [photo('a'), video, photo('c')],
    endCursor: 'c',
    hasNextPage: false,
  });
  jest.mocked(resolveLibraryAsset).mockImplementation(async (asset) => ({
    uri: `file:///DCIM/${asset.id}.${asset.type === 'video' ? 'mov' : 'jpg'}`,
    fileName: `${asset.id}.${asset.type === 'video' ? 'mov' : 'jpg'}`,
    type: asset.type,
  }));
  jest.mocked(readLocalFileSize).mockResolvedValue(1000);
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

test('누른 순서대로 번호를 붙이고, 추가를 누르면 그 순서로 올릴 파일을 돌려준다', async () => {
  await renderPicker();
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: '동영상, 0:15' }));
  await user.press(screen.getAllByRole('button', { name: '사진' })[0]);

  expect(screen.getByRole('button', { name: '동영상, 0:15' })).toBeSelected();
  expect(screen.getByText('2/4')).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: '추가 2' }));

  expect(onPicked).toHaveBeenCalledWith(
    [
      expect.objectContaining({ type: 'VIDEO', uri: 'file:///DCIM/v.mov', previewUri: 'ph://v' }),
      expect.objectContaining({ type: 'PHOTO', uri: 'file:///DCIM/a.jpg', previewUri: 'ph://a' }),
    ],
    null,
  );
});

test('아무것도 고르지 않으면 추가할 수 없다', async () => {
  await renderPicker();
  expect(await screen.findByRole('button', { name: '추가' })).toBeDisabled();
});

test('남은 칸보다 많이 고르면 더 고르지 않고 알린다', async () => {
  await renderPicker(1);
  const user = userEvent.setup();
  const [first, second] = await screen.findAllByRole('button', { name: '사진' });

  await user.press(first);
  await user.press(second);

  expect(screen.getByText('1개까지 고를 수 있어요.')).toBeOnTheScreen();
  expect(second).not.toBeSelected();
});

test('미리보기 중인 고른 칸을 다시 누르면 뺀다', async () => {
  await renderPicker();
  const user = userEvent.setup();
  const [first] = await screen.findAllByRole('button', { name: '사진' });

  await user.press(first);
  await user.press(first);

  expect(first).not.toBeSelected();
  expect(screen.getByRole('button', { name: '추가' })).toBeDisabled();
});

test('앨범을 고르면 그 앨범을 읽는다', async () => {
  await renderPicker();
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: '앨범 고르기' }));
  await user.press(await screen.findByText('즐겨찾기'));

  expect(getLibraryPage).toHaveBeenLastCalledWith('fav', undefined);
  expect(screen.getAllByText('즐겨찾기').length).toBeGreaterThan(0);
});

test('사진 접근을 막았으면 설정 열기를 보인다', async () => {
  jest.mocked(ensureLibraryAccess).mockResolvedValueOnce('blocked');
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  await renderPicker();
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: '설정 열기' }));

  expect(openSettings).toHaveBeenCalled();
  expect(getLibraryPage).not.toHaveBeenCalled();
});

test('일부 사진만 허용했으면 더 선택하기로 시스템 선택 창을 연다', async () => {
  jest.mocked(ensureLibraryAccess).mockResolvedValueOnce('limited');
  await renderPicker();
  const user = userEvent.setup();

  expect(await screen.findByText('허용한 사진만 보여요.')).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: '더 선택하기' }));

  expect(openLibrarySelection).toHaveBeenCalled();
});

test('닫기를 누르면 onClose', async () => {
  await renderPicker();
  const user = userEvent.setup();
  await user.press(await screen.findByRole('button', { name: '닫기' }));
  expect(onClose).toHaveBeenCalled();
});
