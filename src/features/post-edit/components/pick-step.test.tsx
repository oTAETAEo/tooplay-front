import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Dimensions, Linking } from 'react-native';

import { readLocalFileSize } from '@/shared/api/upload';
import { setupI18n } from '@/shared/i18n';
import { formatMonthDay } from '@/shared/lib/date';
import { ToastProvider } from '@/shared/ui';

import { MAX_POST_VIDEO_BYTES } from '../media-file';
import {
  ensureLibraryAccess,
  getLibraryAlbums,
  getLibraryPage,
  openLibrarySelection,
  resolveLibraryAsset,
  type LibraryAsset,
} from '../media-library';
import { PickStep } from './pick-step';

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

const SEP_29 = Date.UTC(2026, 8, 29, 3);
const photo = (id: string): LibraryAsset => ({
  id,
  uri: `ph://${id}`,
  type: 'image',
  duration: 0,
  creationTime: SEP_29,
});
const video: LibraryAsset = {
  id: 'v',
  uri: 'ph://v',
  type: 'video',
  duration: 15,
  creationTime: SEP_29,
};

const clients: QueryClient[] = [];
function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

const onClose = jest.fn();
const onNext = jest.fn();
async function renderPicker(remaining = 4) {
  await render(<PickStep remaining={remaining} onClose={onClose} onNext={onNext} />, {
    wrapper: Providers,
  });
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

test('처음에는 첫 칸 한 장이 골라져 있고, 다음을 누르면 그 파일로 넘어간다', async () => {
  await renderPicker();
  const user = userEvent.setup();

  const [first] = await screen.findAllByRole('button', { name: '사진' });
  expect(first).toBeSelected();
  await user.press(screen.getByRole('button', { name: '다음' }));

  expect(onNext).toHaveBeenCalledWith(
    [expect.objectContaining({ type: 'PHOTO', uri: 'file:///DCIM/a.jpg', previewUri: 'ph://a' })],
    { selected: [photo('a')], previewId: 'a' },
  );
});

test('한 장 고르기에서는 누른 칸 하나만 고른다', async () => {
  await renderPicker();
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: '동영상, 0:15' }));

  expect(screen.getByRole('button', { name: '동영상, 0:15' })).toBeSelected();
  expect(screen.getAllByRole('button', { name: '사진' })[0]).not.toBeSelected();
});

test('선택을 켜면 누른 순서대로 번호를 붙이고 그 순서로 넘긴다', async () => {
  await renderPicker();
  const user = userEvent.setup();
  await screen.findAllByRole('button', { name: '사진' });

  await user.press(screen.getByRole('button', { name: '여러 장 선택' }));
  await user.press(screen.getByRole('button', { name: '동영상, 0:15' }));

  expect(screen.getByText('2/4')).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: '다음' }));
  expect(onNext).toHaveBeenCalledWith(
    [
      expect.objectContaining({ uri: 'file:///DCIM/a.jpg' }),
      expect.objectContaining({ uri: 'file:///DCIM/v.mov' }),
    ],
    { selected: [photo('a'), video], previewId: 'v' },
  );
});

test('선택을 다시 끄면 미리보기 중인 한 장만 남는다', async () => {
  await renderPicker();
  const user = userEvent.setup();
  await screen.findAllByRole('button', { name: '사진' });
  const multi = screen.getByRole('button', { name: '여러 장 선택' });

  await user.press(multi);
  await user.press(screen.getByRole('button', { name: '동영상, 0:15' }));
  await user.press(multi);

  expect(multi).not.toBeSelected();
  expect(screen.getByRole('button', { name: '동영상, 0:15' })).toBeSelected();
  expect(screen.getAllByRole('button', { name: '사진' })[0]).not.toBeSelected();
});

test('여러 장에서 남은 칸보다 많이 고르면 더 고르지 않고 알린다', async () => {
  await renderPicker(1);
  const user = userEvent.setup();
  const [, second] = await screen.findAllByRole('button', { name: '사진' });

  await user.press(screen.getByRole('button', { name: '여러 장 선택' }));
  await user.press(second);

  expect(screen.getByText('1개까지 고를 수 있어요.')).toBeOnTheScreen();
  expect(second).not.toBeSelected();
});

test('여러 장에서 모두 빼면 다음을 누를 수 없다', async () => {
  await renderPicker();
  const user = userEvent.setup();
  const [first] = await screen.findAllByRole('button', { name: '사진' });

  await user.press(screen.getByRole('button', { name: '여러 장 선택' }));
  await user.press(first);

  expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
});

test('조건에 맞지 않는 것은 빼고 알린 뒤 나머지로 넘어간다', async () => {
  jest
    .mocked(readLocalFileSize)
    .mockImplementation(async (uri) => (uri.endsWith('mov') ? MAX_POST_VIDEO_BYTES + 1 : 1000));
  await renderPicker();
  const user = userEvent.setup();
  await screen.findAllByRole('button', { name: '사진' });

  await user.press(screen.getByRole('button', { name: '여러 장 선택' }));
  await user.press(screen.getByRole('button', { name: '동영상, 0:15' }));
  await user.press(screen.getByRole('button', { name: '다음' }));

  expect(await screen.findByText('사진은 20MB, 영상은 50MB까지 올릴 수 있어요.')).toBeOnTheScreen();
  expect(onNext).toHaveBeenCalledWith([expect.objectContaining({ uri: 'file:///DCIM/a.jpg' })], {
    selected: [photo('a')],
    previewId: 'a',
  });
});

test('남는 것이 없으면 고르기 화면에 머문다', async () => {
  jest.mocked(readLocalFileSize).mockResolvedValue(MAX_POST_VIDEO_BYTES * 10);
  await renderPicker();
  const user = userEvent.setup();
  await screen.findAllByRole('button', { name: '사진' });

  await user.press(screen.getByRole('button', { name: '다음' }));

  expect(await screen.findByText('사진은 20MB, 영상은 50MB까지 올릴 수 있어요.')).toBeOnTheScreen();
  expect(onNext).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: '다음' })).toBeEnabled();
});

test('격자를 넘기는 동안 보이는 칸의 날짜를 띄운다', async () => {
  await renderPicker();
  await screen.findAllByRole('button', { name: '사진' });

  await fireEvent.scroll(screen.getByTestId('picker-grid'), {
    nativeEvent: {
      contentOffset: { x: 0, y: 10 },
      contentSize: { width: 360, height: 2000 },
      layoutMeasurement: { width: 360, height: 800 },
    },
  });

  expect(screen.getByText(formatMonthDay(new Date(SEP_29).toISOString()))).toBeOnTheScreen();
});

test('사진이 적어도 격자를 올려 미리보기를 끝까지 접을 수 있고, 반쯤 놓으면 접힘/펼침으로 맞춘다', async () => {
  // 인스타그램처럼 시트를 올리면 미리보기가 접힌다. 칸이 적으면 목록이 짧아 접다가 튕겨 내려왔다
  await renderPicker();
  await screen.findAllByRole('button', { name: '사진' });
  const grid = screen.getByTestId('picker-grid');

  await fireEvent(grid, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 500 } },
  });

  const { width, height } = Dimensions.get('window');
  const previewSize = Math.min(width, height * 0.4);
  expect(grid.props.contentContainerStyle).toEqual(
    expect.objectContaining({ minHeight: 500 + previewSize }),
  );
  expect(grid).toHaveProp('snapToOffsets', [0, previewSize]);
  expect(grid).toHaveProp('snapToEnd', false);
});

test('채우기 버튼으로 미리보기를 꽉 채우기와 전체 보기 사이로 바꾼다', async () => {
  await renderPicker();
  const user = userEvent.setup();
  await screen.findAllByRole('button', { name: '사진' });
  const fit = screen.getByRole('button', { name: '미리보기 꽉 채우기' });

  expect(screen.getByTestId('picker-preview-image')).toHaveProp('contentFit', 'contain');
  await user.press(fit);

  expect(fit).toBeSelected();
  expect(screen.getByTestId('picker-preview-image')).toHaveProp('contentFit', 'cover');
});

test('앨범을 고르면 그 앨범을 읽는다', async () => {
  await renderPicker();
  const user = userEvent.setup();

  await screen.findAllByRole('button', { name: '사진' });
  await user.press(screen.getByRole('button', { name: '앨범 고르기' }));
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

test('일부 사진만 허용했으면 알리고, 관리로 시스템 선택 창을 연다', async () => {
  jest.mocked(ensureLibraryAccess).mockResolvedValueOnce('limited');
  await renderPicker();
  const user = userEvent.setup();

  await screen.findAllByRole('button', { name: '사진' });
  expect(
    screen.getByText(
      '선택한 일부 사진과 동영상에만 액세스할 수 있는 권한을 TOOPLAY 앱에 부여했습니다.',
    ),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: '관리' }));

  expect(openLibrarySelection).toHaveBeenCalled();
});

test('닫기를 누르면 onClose', async () => {
  await renderPicker();
  const user = userEvent.setup();
  await user.press(await screen.findByRole('button', { name: '닫기' }));
  expect(onClose).toHaveBeenCalled();
});
