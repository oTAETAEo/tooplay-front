import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { useIsFocused, usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { api } from '@/shared/api/client';
import { shokTileKeysFor, type ShokTile, type ShokTilePage } from '@/shared/api/shok-tiles';
import { setupI18n } from '@/shared/i18n';
import { getMediaSheetTop } from '@/shared/lib/media-sheet';
import { ToastProvider } from '@/shared/ui';

import { recordPostView } from '@/shared/api/post-actions';
import { getShokPost } from './api';
import { ShokViewerScreen } from './shok-viewer-screen';
import { makeShokPost } from './test-utils/shok-fixture';
import type { ShokPost } from './types';

jest.mock('./api', () => ({
  getShokPost: jest.fn(),
}));
jest.mock('@/shared/api/post-actions', () => ({
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  recordPostView: jest.fn(),
}));
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  api: { get: jest.fn() },
}));
const mockGetShokPost = jest.mocked(getShokPost);
const mockRecordShokView = jest.mocked(recordPostView);
const mockApiGet = jest.mocked(api.get);
const mockSetOptions = jest.fn();
const mockSetParentOptions = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: jest.fn(),
  usePathname: jest.fn(),
  useNavigation: () => ({
    setOptions: mockSetOptions,
    getParent: () => ({ setOptions: mockSetParentOptions }),
  }),
}));
const mockUseIsFocused = jest.mocked(useIsFocused);
const mockUsePathname = jest.mocked(usePathname);

type FakePlayer = { source: string; play: jest.Mock };
const players: FakePlayer[] = jest.requireMock('expo-video').__players;

/** 테스트 화면 크기. 글 한 장이 이 크기를 꽉 채운다 */
const WIDTH = 360;
const HEIGHT = 700;

const clients: QueryClient[] = [];

function createClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return client;
}

const tile = (postId: number): ShokTile => ({
  postId,
  previewMedia: {
    mediaId: postId,
    type: 'VIDEO',
    previewUrl: `https://cdn.test/${postId}.jpg`,
    videoUrl: null,
  },
  viewCount: 10,
});

const tilePage = (postIds: number[], hasNext = false): ShokTilePage => ({
  posts: postIds.map(tile),
  nextCursor: hasNext ? 'next' : null,
  hasNext,
});

/** 격자가 이미 받아 둔 목록을 캐시에 넣는다 */
function seedTiles(client: QueryClient, postIds: number[], keyword?: string, hasNext = false) {
  client.setQueryData<InfiniteData<ShokTilePage, string | undefined>>(
    shokTileKeysFor({ keyword }),
    { pages: [tilePage(postIds, hasNext)], pageParams: [undefined] },
  );
}

/** 글마다 다른 동영상을 가진 쇽 글 */
const shokPost = (id: number): ShokPost =>
  makeShokPost({
    id,
    media: [{ id: id * 10, url: `https://cdn.test/${id}.mp4`, thumbnailUrl: null, type: 'VIDEO' }],
  });

async function renderViewer(
  client: QueryClient,
  props: { postId: number; keyword?: string; onBack?: () => void },
  bottomInset = 0,
) {
  const insets = { top: 0, left: 0, right: 0, bottom: bottomInset };
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SafeAreaInsetsContext.Provider value={insets}>
      <QueryClientProvider client={client}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    </SafeAreaInsetsContext.Provider>
  );
  await rntlRender(<ShokViewerScreen myUserId={1} onBack={jest.fn()} {...props} />, {
    wrapper: Wrapper,
  });
}

/** 목록은 차지한 크기를 안 뒤에 그린다. 테스트에는 레이아웃이 없어 직접 알려 준다 */
async function layOut() {
  fireEvent(await screen.findByTestId('shok-viewer-body'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: HEIGHT } },
  });
  return screen.findByTestId('shok-viewer-list');
}

/** index번째 글로 넘긴다. 첫 위치(initialScrollIndex)로 가는 것도 기기에서는 이 스크롤로 알린다 */
async function scrollTo(index: number) {
  const list = screen.getByTestId('shok-viewer-list');
  const count = list.props.data.length;
  await act(async () => {
    fireEvent(list, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: WIDTH, height: HEIGHT } },
    });
    fireEvent(list, 'contentSizeChange', WIDTH, HEIGHT * count);
  });
  await act(async () =>
    fireEvent.scroll(list, {
      nativeEvent: {
        contentOffset: { x: 0, y: HEIGHT * index },
        contentSize: { width: WIDTH, height: HEIGHT * count },
        layoutMeasurement: { width: WIDTH, height: HEIGHT },
      },
    }),
  );
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  players.splice(0);
  mockUseIsFocused.mockReturnValue(true);
  mockUsePathname.mockReturnValue('/shok/2');
  mockRecordShokView.mockResolvedValue(undefined);
  mockGetShokPost.mockImplementation((postId) => Promise.resolve(shokPost(postId)));
});
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  getMediaSheetTop().set(Infinity);
});

describe('ShokViewerScreen', () => {
  test('탭 바 없이 화면 끝까지 그리므로, 아래 글자와 버튼을 아래 안전 영역만큼 올린다', async () => {
    const client = createClient();
    seedTiles(client, [1, 2, 3]);
    await renderViewer(client, { postId: 2 }, 34);

    await layOut();
    await scrollTo(1);
    // 쇽 탭의 아래 여백 24에 홈 막대 영역 34를 더한다
    const overlays = await screen.findAllByTestId('shok-item-overlay');
    overlays.forEach((overlay) => expect(overlay).toHaveStyle({ bottom: 24 + 34 }));
  });

  test('격자 목록에서 누른 글부터 보이고, 앞뒤 글을 미리 받는다', async () => {
    const client = createClient();
    seedTiles(client, [1, 2, 3]);
    await renderViewer(client, { postId: 2 });

    const list = await layOut();
    expect(list.props.initialScrollIndex).toBe(1);
    expect(list.props.data.map((item: ShokTile) => item.postId)).toEqual([1, 2, 3]);
    await scrollTo(1);

    await waitFor(() => expect(mockGetShokPost).toHaveBeenCalledWith(2));
    await waitFor(() => expect(mockGetShokPost).toHaveBeenCalledWith(1));
    expect(mockGetShokPost).toHaveBeenCalledWith(3);
    // 지금 글(2)의 동영상만 재생한다
    await waitFor(() =>
      expect(players.find((p) => p.source.includes('/2.mp4'))?.play).toHaveBeenCalled(),
    );
    players
      .filter((p) => !p.source.includes('/2.mp4'))
      .forEach((p) => expect(p.play).not.toHaveBeenCalled());
    // 목록을 다시 받지 않는다(다시 받으면 앞에 새 글이 끼어 위치가 밀린다)
    expect(mockApiGet).not.toHaveBeenCalled();
  });

  test('검색어가 있으면 그 검색 결과 목록을 이어서 보인다', async () => {
    const client = createClient();
    seedTiles(client, [1, 2, 3]);
    seedTiles(client, [7, 8], 'run');
    await renderViewer(client, { postId: 8, keyword: 'run' });

    const list = await layOut();
    expect(list.props.data.map((item: ShokTile) => item.postId)).toEqual([7, 8]);
    expect(list.props.initialScrollIndex).toBe(1);
    await waitFor(() => expect(mockGetShokPost).toHaveBeenCalledWith(8));
    expect(await screen.findByText('제동은옵션')).toBeOnTheScreen();
  });

  test('캐시에 목록이 없으면 첫 페이지를 받고, 그 안에 글이 없으면 그 글 하나만 보인다', async () => {
    let resolvePage: (page: ShokTilePage) => void = () => undefined;
    mockApiGet.mockReturnValueOnce(new Promise((resolve) => (resolvePage = resolve)));
    const client = createClient();
    await renderViewer(client, { postId: 9 });

    // 받는 동안 쇽 탭처럼 글 배치를 닮은 뼈대를 보인다(바로 오면 보이지 않도록 잠깐 기다린 뒤)
    expect(screen.queryByTestId('shok-skeleton')).toBeNull();
    expect(await screen.findByLabelText('불러오는 중')).toHaveProp('testID', 'shok-skeleton');
    await act(async () => resolvePage(tilePage([1, 2], true)));

    const list = await layOut();
    expect(list.props.data.map((item: ShokTile) => item.postId)).toEqual([9]);
    await waitFor(() => expect(mockGetShokPost).toHaveBeenCalledWith(9));
    expect(await screen.findByText('제동은옵션')).toBeOnTheScreen();
    // 다음 페이지를 더 넘겨 찾지 않는다
    await act(async () => fireEvent(list, 'endReached'));
    expect(mockApiGet).toHaveBeenCalledTimes(1);
  });

  test('끝에 가까워지면 다음 페이지를 받아 목록에 붙인다', async () => {
    mockApiGet.mockResolvedValueOnce(tilePage([4, 5]));
    const client = createClient();
    seedTiles(client, [1, 2, 3], undefined, true);
    await renderViewer(client, { postId: 2 });

    const list = await layOut();
    await act(async () => fireEvent(list, 'endReached'));

    expect(mockApiGet).toHaveBeenCalledWith('/api/v1/post/shok/explore', {
      params: { cursor: 'next', size: 30 },
    });
    await waitFor(() =>
      expect(
        screen.getByTestId('shok-viewer-list').props.data.map((item: ShokTile) => item.postId),
      ).toEqual([1, 2, 3, 4, 5]),
    );
  });

  test('쇽 탭처럼 본문 아래에 운동 기록 줄을 보인다', async () => {
    mockGetShokPost.mockImplementation((postId) =>
      Promise.resolve({
        ...shokPost(postId),
        stats: { distanceKm: 42.5, elevGainM: 168, caloriesCal: null },
      }),
    );
    const client = createClient();
    seedTiles(client, [1]);
    await renderViewer(client, { postId: 1 });
    await layOut();
    await scrollTo(0);

    expect(await screen.findByLabelText('거리 42.5km')).toBeOnTheScreen();
    expect(screen.getByLabelText('획득고도 168m')).toBeOnTheScreen();
  });

  test('글 내용을 받는 동안은 격자의 미리보기를 꽉 채워 보인다', async () => {
    mockGetShokPost.mockReturnValue(new Promise<ShokPost>(() => undefined));
    const client = createClient();
    seedTiles(client, [2]);
    await renderViewer(client, { postId: 2 });
    await layOut();

    const preview = await screen.findByTestId('shok-viewer-preview');
    expect(preview.props.source).toEqual([
      expect.objectContaining({ uri: 'https://cdn.test/2.jpg' }),
    ]);
    // 길어지면 미리보기는 그대로 두고 그 위에 글자·버튼 뼈대를 겹친다
    expect(await screen.findByTestId('shok-skeleton')).toBeOnTheScreen();
    expect(screen.getByTestId('shok-viewer-preview')).toBeOnTheScreen();
  });

  test('글 내용이 오면 뼈대를 걷고 글을 그린다', async () => {
    let resolvePost: (post: ShokPost) => void = () => undefined;
    mockGetShokPost.mockReturnValue(new Promise<ShokPost>((resolve) => (resolvePost = resolve)));
    const client = createClient();
    seedTiles(client, [2]);
    await renderViewer(client, { postId: 2 });
    await layOut();
    await screen.findByTestId('shok-skeleton');

    await act(async () => resolvePost(shokPost(2)));

    expect(await screen.findByText('제동은옵션')).toBeOnTheScreen();
    expect(screen.queryByTestId('shok-skeleton')).toBeNull();
  });

  test('볼 수 없게 된 글이면 그 자리에 문구를 보인다', async () => {
    mockGetShokPost.mockRejectedValue(new Error('not found'));
    const client = createClient();
    seedTiles(client, [2]);
    await renderViewer(client, { postId: 2 });
    await layOut();

    expect(await screen.findByText('볼 수 없는 쇽이에요')).toBeOnTheScreen();
  });

  test('지금 글이 바뀔 때마다 조회를 한 번씩 올린다', async () => {
    // 글 내용은 이 테스트와 상관없어 받는 중으로 둔다
    mockGetShokPost.mockReturnValue(new Promise<ShokPost>(() => undefined));
    const client = createClient();
    seedTiles(client, [1, 2, 3]);
    await renderViewer(client, { postId: 2 });
    await layOut();

    await waitFor(() => expect(mockRecordShokView).toHaveBeenCalledWith(2));
    await scrollTo(1);
    await scrollTo(2);
    await waitFor(() => expect(mockRecordShokView).toHaveBeenCalledWith(3));
    await scrollTo(1);

    expect(mockRecordShokView.mock.calls.map(([id]) => id)).toEqual([2, 3]);
  });

  test('뒤로 버튼을 누르면 onBack을 부른다', async () => {
    const onBack = jest.fn();
    const client = createClient();
    seedTiles(client, [2]);
    await renderViewer(client, { postId: 2, onBack });

    await userEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('댓글 시트가 없으면 뒤로 버튼이 보인다', async () => {
    const client = createClient();
    seedTiles(client, [2]);
    await renderViewer(client, { postId: 2 });

    expect(screen.getByTestId('shok-viewer-back')).toHaveStyle({ opacity: 1 });
  });

  test('댓글 시트가 올라오면 글 위의 다른 버튼처럼 뒤로 버튼도 흐려진다', async () => {
    const client = createClient();
    seedTiles(client, [2]);
    getMediaSheetTop().set(300);
    await renderViewer(client, { postId: 2 });

    expect(screen.getByTestId('shok-viewer-back')).toHaveStyle({ opacity: 0 });
  });

  test('루트 Stack에 올라간 화면이라 자기 상태 표시줄을 흰색으로 바꾼다', async () => {
    const client = createClient();
    seedTiles(client, [2]);
    await renderViewer(client, { postId: 2 });

    expect(mockSetOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'light' });
    expect(mockSetParentOptions).not.toHaveBeenCalled();
  });
});
