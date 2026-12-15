import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Dimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import * as Haptics from 'expo-haptics';

import { ApiError } from '@/shared/api/client';
import { notifyPostRemoved, registerPostCache } from '@/shared/entities/post';
import { colors } from '@/shared/theme';
import { setupI18n } from '@/shared/i18n';
import { getMapboxConfig } from '@/shared/lib/mapbox';
import { ToastProvider } from '@/shared/ui';

import { likePost, recordPostView, unlikePost } from '@/shared/api/post-actions';
import { getPostDetail } from './api';
import { postDetailKeys } from './queries';
import { PostDetailScreen } from './post-detail-screen';
import { makePostDetail } from './test-utils/post-detail-fixture';

jest.mock('./api', () => ({
  getPostDetail: jest.fn(),
}));
jest.mock('@/shared/api/post-actions', () => ({
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  recordPostView: jest.fn(),
}));
// 화면 들어오기 끝(transitionEnd)은 기본으로 바로 알린다. 미루기를 보는 테스트만 붙잡아 둔다
let mockHoldTransition = false;
let mockEndTransition: (() => void) | null = null;
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useNavigation: () => ({
    addListener: (_type: string, callback: () => void) => {
      if (mockHoldTransition) mockEndTransition = callback;
      else callback();
      return () => {};
    },
  }),
}));
// 지도 토큰은 기본으로 없다. 지도가 필요한 테스트만 값을 준다
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('@/shared/lib/mapbox', () => ({
  ...jest.requireActual('@/shared/lib/mapbox'),
  getMapboxConfig: jest.fn(() => null),
}));

const mockGetPostDetail = jest.mocked(getPostDetail);
const mockRecordPostView = jest.mocked(recordPostView);
const mockLikePost = jest.mocked(likePost);
const mockUnlikePost = jest.mocked(unlikePost);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
});

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockHoldTransition = false;
  mockEndTransition = null;
  mockGetPostDetail.mockReset();
  mockRecordPostView.mockResolvedValue(undefined as never);
});
const unregisters: (() => void)[] = [];
afterEach(() => {
  unregisters.splice(0).forEach((fn) => fn());
  queryClient.clear();
});

async function renderScreen(
  onLikedChange = jest.fn(),
  onBack = jest.fn(),
  { openComments = false } = {},
) {
  unregisters.push(
    registerPostCache({
      setLiked: (_qc, postId, liked) => onLikedChange(postId, liked),
    }),
  );
  await render(<PostDetailScreen postId={1} onBack={onBack} openComments={openComments} />, {
    wrapper,
  });
  return { onLikedChange, onBack };
}

const INSET_TOP = 50;

/** 상태 표시줄 높이(INSET_TOP)가 있는 기기에서 그린다 */
async function renderScreenWithInsets() {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 402, height: 874 },
        insets: { top: INSET_TOP, right: 0, bottom: 34, left: 0 },
      }}
    >
      <PostDetailScreen postId={1} onBack={jest.fn()} />
    </SafeAreaProvider>,
    { wrapper },
  );
}

/** 기록 시트가 그 높이(0 아래, 1 중간, 2 위)로 멈춘 것처럼 알린다 */
async function settleSheet(index: number) {
  await fireEvent(screen.getByTestId('bottom-sheet'), 'change', index);
}

const MAP_CONFIG = {
  token: 'pk.test',
  style: 'mapbox/streets-v12',
  darkStyle: 'mapbox/dark-v11',
};

describe('PostDetailScreen', () => {
  test('시안 글: 제목, 좋아요 수, 기록 카드, 종목, 그래프 순서를 보여 준다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    expect(await screen.findByText('Great Ride!')).toBeOnTheScreen();
    expect(screen.getByText('170')).toBeOnTheScreen();
    expect(screen.getByText('Cycle')).toBeOnTheScreen();
    expect(screen.getByText('Wahoo ELEMNT BOLT')).toBeOnTheScreen();
    expect(screen.getByText('거리')).toBeOnTheScreen();
    expect(screen.getByText('칼로리')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getAllByTestId('line-chart')).toHaveLength(5));
    // 그래프 머리 순서. 같은 이름이 기록 카드에도 있어 그래프 이름만 순서를 본다
    const names = ['파워', '심박수', '속도', '케이던스', '고도'];
    const texts = screen
      .getAllByText(new RegExp(`^(${names.join('|')})$`))
      .map((n) => n.props.children);
    expect(texts).toEqual(names);
  });

  test('그래프는 화면이 다 들어온 뒤에 그린다(누르자마자 화면이 넘어가게)', async () => {
    mockHoldTransition = true;
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');

    expect(screen.queryAllByTestId('line-chart')).toHaveLength(0);

    await act(async () => mockEndTransition?.());
    await waitFor(() => expect(screen.getAllByTestId('line-chart')).toHaveLength(5));
  });

  test('러닝 글: 파워 그래프가 없고 페이스 그래프가 있다', async () => {
    mockGetPostDetail.mockResolvedValue({
      activity: makePostDetail({
        type: 'Running',
        power: null,
        pace: {
          unit: '/km',
          xAxisUnit: 'm',
          avg: 5.5,
          max: 4.25,
          graph: [
            { t: 0, v: 6 },
            { t: 1000, v: 4.25 },
          ],
        },
      }),
    });
    await renderScreen();

    expect(await screen.findByText('페이스')).toBeOnTheScreen();
    expect(screen.queryByText('파워')).toBeNull();
    expect(screen.getByText('Run')).toBeOnTheScreen();
  });

  test('좋아요를 누르면 171이 되고 onLikedChange(1, true)를 부른다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    mockLikePost.mockResolvedValue(undefined as never);
    const { onLikedChange } = await renderScreen();

    await userEvent.press(await screen.findByRole('button', { name: '좋아요' }));

    expect(await screen.findByText('171')).toBeOnTheScreen();
    expect(onLikedChange).toHaveBeenCalledWith(1, true);
    expect(mockLikePost).toHaveBeenCalledWith(1);
    expect(mockUnlikePost).not.toHaveBeenCalled();
  });

  test('좋아요가 실패하면 170으로 돌아가고 토스트를 띄우고 onLikedChange(1, false)를 부른다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    mockLikePost.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'POST like'));
    const { onLikedChange } = await renderScreen();

    await userEvent.press(await screen.findByRole('button', { name: '좋아요' }));

    await waitFor(() => expect(onLikedChange).toHaveBeenLastCalledWith(1, false));
    expect(screen.getByText('170')).toBeOnTheScreen();
    expect(await screen.findByText(/네트워크|연결/)).toBeOnTheScreen();
  });

  test('작성자, 소셜, 기기, 종목이 모두 없는 글도 그려진다', async () => {
    mockGetPostDetail.mockResolvedValue({
      activity: makePostDetail({
        author: null,
        social: null,
        device: null,
        dataSource: null,
        type: null,
        map: null,
        images: [],
      }),
    });
    await renderScreen();

    expect(await screen.findByText('Great Ride!')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '뒤로 가기' })).toBeOnTheScreen();
  });

  test('뒤로 가기 원은 흰 화면 위에서도 보이게 테두리와 그림자가 있다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    await screen.findByText('Great Ride!');
    expect(screen.getByTestId('back-button-bg')).toHaveStyle({
      backgroundColor: colors.light.floatingControl,
      borderWidth: 1,
      borderColor: colors.light.border,
      shadowColor: colors.light.shadow,
    });
  });

  test('볼 수 없는 글(POST_001)이면 안내와 뒤로 가기만 있고 다시 시도는 없다', async () => {
    mockGetPostDetail.mockRejectedValue(new ApiError(404, 'POST_001', 'not found'));
    const { onBack } = await renderScreen();

    expect(await screen.findByText(/볼 수 없는 글이에요/)).toBeOnTheScreen();
    expect(screen.queryByText('다시 시도')).toBeNull();

    await userEvent.press(screen.getByText('뒤로 가기'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('받은 글이 있으면 새로고침이 실패해도 화면을 그대로 둔다', async () => {
    mockGetPostDetail.mockResolvedValueOnce({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');

    mockGetPostDetail.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'GET detail'));
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: postDetailKeys.all });
      // 구독자에게 알리는 것이 한 틱 늦게 일어난다
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // 새로고침이 실제로 실패했는지 확인한다(안 그러면 이 테스트는 아무것도 증명하지 못한다)
    expect(queryClient.getQueryState(postDetailKeys.detail(1))?.status).toBe('error');
    expect(screen.getByText('Great Ride!')).toBeOnTheScreen();
    expect(screen.queryByText('다시 시도')).toBeNull();
  });

  test('열면 조회수를 한 번 올린다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');

    expect(mockRecordPostView).toHaveBeenCalledTimes(1);
    expect(mockRecordPostView).toHaveBeenCalledWith(1);
  });

  test('댓글 버튼은 글 번호와 글쓴이를 넘겨 댓글 시트를 연다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    await userEvent.press(await screen.findByRole('button', { name: '댓글' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/comments',
      params: { postId: '1', authorId: '7', authorName: '제동은옵션' },
    });
  });

  test('댓글과 함께 열면(댓글 알림) 화면이 다 들어온 뒤 글쓴이를 넘겨 댓글 시트를 한 번 연다', async () => {
    mockHoldTransition = true;
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen(jest.fn(), jest.fn(), { openComments: true });
    await screen.findByText('Great Ride!');
    expect(router.push).not.toHaveBeenCalled();

    await act(async () => mockEndTransition?.());

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({
        pathname: '/post/[postId]/comments',
        params: { postId: '1', authorId: '7', authorName: '제동은옵션' },
      }),
    );
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  test('그냥 열면 댓글 시트를 띄우지 않는다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');

    expect(router.push).not.toHaveBeenCalled();
  });

  test('⋮ 버튼은 글 번호와 글쓴이를 넘겨 메뉴 시트를 연다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    await userEvent.press(await screen.findByRole('button', { name: '더 보기 메뉴' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/menu',
      params: { postId: '1', authorId: '7' },
    });
  });

  test('메뉴에서 이 글을 아카이브하거나 지우면 화면을 닫는다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    const { onBack } = await renderScreen();
    await screen.findByText('Great Ride!');

    await act(() => notifyPostRemoved(1));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  describe('상태 표시줄 배경 띠', () => {
    test('맨 위 영역(지도나 사진)이 있으면 띠를 두지 않아, 시트를 끝까지 올려도 위쪽에 뒤의 지도·사진이 보인다', async () => {
      mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
      await renderScreenWithInsets();
      await screen.findByText('Great Ride!');
      await settleSheet(2);

      expect(screen.queryByTestId('status-strip')).toBeNull();
    });

    test('맨 위 영역이 없으면 처음부터 띠가 있고, 뒤로 가기 버튼 자리만큼 비워 둔다', async () => {
      mockGetPostDetail.mockResolvedValue({
        activity: makePostDetail({ map: null, images: [] }),
      });
      await renderScreenWithInsets();
      await screen.findByText('Great Ride!');

      expect(screen.getByTestId('status-strip')).toHaveStyle({ height: INSET_TOP });
      expect(screen.getByTestId('hero-spacer')).toHaveStyle({ height: INSET_TOP + 40 + 2 * 8 });
      expect(screen.getByRole('button', { name: '뒤로 가기' })).toBeOnTheScreen();
    });
  });

  test('상세에 지도가 없는 옛 글은 넘겨받은 피드 지도를 맨 위에 그린다', async () => {
    jest.mocked(getMapboxConfig).mockReturnValue({
      token: 'pk.test',
      style: 'mapbox/streets-v12',
      darkStyle: 'mapbox/dark-v11',
    });
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail({ map: null, images: [] }) });
    const fallbackMap = {
      encoded_polyline: '_p~iF~ps|U_ulLnnqC',
      start: { lat: 38.5, lng: -120.2 },
      end: { lat: 40.7, lng: -120.95 },
    };
    await render(<PostDetailScreen postId={1} onBack={jest.fn()} fallbackMap={fallbackMap} />, {
      wrapper,
    });
    await screen.findByText('Great Ride!');

    expect(screen.getByTestId('map-view')).toBeOnTheScreen();
    expect(screen.queryByTestId('hero-spacer')).toBeNull();
  });

  test('시트 높이는 아래(손잡이), 중간(4:5 아래), 위(뒤로 가기 줄 아래)다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreenWithInsets();
    await screen.findByText('Great Ride!');
    const { width, height } = Dimensions.get('window');

    expect(screen.getByTestId('bottom-sheet')).toHaveProp('snapPoints', [
      // 손잡이 29 + 홈 표시줄 34
      29 + 34,
      height - Math.round(width * 1.25),
      // 위에서도 뒤로 가기 버튼(위 8 + 지름 40 + 아래 8)이 본문을 가리지 않는다
      height - (INSET_TOP + 56),
    ]);
    expect(screen.getByTestId('bottom-sheet')).toHaveProp('index', 1);
  });

  test('시트가 위에 있으면 동영상을 틀지 않는다', async () => {
    const players: { play: jest.Mock; pause: jest.Mock }[] =
      jest.requireMock('expo-video').__players;
    players.splice(0);
    mockGetPostDetail.mockResolvedValue({
      activity: makePostDetail({
        map: null,
        images: [
          {
            type: 'VIDEO',
            url: 'https://example.com/v.mp4',
            thumbnail_url: 'https://example.com/t.jpg',
            order: 0,
          },
        ],
      }),
    });
    await renderScreen();
    await screen.findByText('Great Ride!');
    const player = players[0]!;
    expect(player.play).toHaveBeenCalled();

    player.pause.mockClear();
    await settleSheet(2);
    expect(player.pause).toHaveBeenCalled();
  });

  test('시트가 아래로 내려가면 지도 아래 여백을 시트 높이에 맞춘다', async () => {
    jest.mocked(getMapboxConfig).mockReturnValue(MAP_CONFIG);
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');
    const snapPoints = screen.getByTestId('bottom-sheet').props.snapPoints;
    const paddingBottom = () =>
      screen.getByTestId('map-camera', { includeHiddenElements: true }).props.bounds.paddingBottom;

    expect(paddingBottom()).toBe(snapPoints[1] + 48);
    await settleSheet(0);
    expect(paddingBottom()).toBe(snapPoints[0] + 48);
    // 위에서는 지도가 가려지니 중간 높이에 맞춰 둔다(다시 내려올 때 중간이 가장 흔하다)
    await settleSheet(2);
    expect(paddingBottom()).toBe(snapPoints[1] + 48);
  });

  test('시트를 중간에서 위로 올리면 맞출 값이 같아도 옮겨 둔 지도를 경로로 되돌린다', async () => {
    const camera = jest.requireMock<{ __camera: { setCamera: jest.Mock } }>(
      '@rnmapbox/maps',
    ).__camera;
    camera.setCamera.mockClear();
    jest.mocked(getMapboxConfig).mockReturnValue(MAP_CONFIG);
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');
    const snapPoints = screen.getByTestId('bottom-sheet').props.snapPoints;

    await settleSheet(2);
    expect(camera.setCamera).toHaveBeenCalledWith(
      expect.objectContaining({
        bounds: expect.objectContaining({ paddingBottom: snapPoints[1] + 48 }),
      }),
    );
  });

  test('아래 상태에서 손잡이 위 띠를 위로 쓸면 시트가 중간으로 올라온다', async () => {
    const gestures: {
      config: { testId?: string };
      handlers: { onEnd?: (e: object, ok: boolean) => void };
    }[] = [];
    const handler = jest.requireMock<{
      GestureDetector: (props: {
        gesture: (typeof gestures)[number];
        children: ReactNode;
      }) => ReactNode;
    }>('react-native-gesture-handler');
    jest.spyOn(handler, 'GestureDetector').mockImplementation(({ gesture, children }) => {
      gestures.push(gesture);
      return children;
    });
    jest.mocked(getMapboxConfig).mockReturnValue(MAP_CONFIG);
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');
    const snapPoints = screen.getByTestId('bottom-sheet').props.snapPoints;
    const paddingBottom = () =>
      screen.getByTestId('map-camera', { includeHiddenElements: true }).props.bounds.paddingBottom;

    // 중간에서는 띠가 없다
    expect(screen.queryByTestId('hero-swipe-band')).toBeNull();
    await settleSheet(0);
    expect(screen.getByTestId('hero-swipe-band')).toBeOnTheScreen();

    const band = gestures.findLast((gesture) => gesture.config.testId === 'hero-map-swipe-up');
    await act(() => band?.handlers.onEnd?.({ translationY: -80, velocityY: 0 }, true));
    expect(paddingBottom()).toBe(snapPoints[1] + 48);
    expect(screen.queryByTestId('hero-swipe-band')).toBeNull();
  });

  test('그래프를 끌어 값을 보는 동안은 본문이 스크롤되지 않는다(시트는 옆 손짓을 받지 않는다)', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await waitFor(() => expect(screen.getAllByTestId('chart-pointer')).toHaveLength(5));
    const area = screen.getAllByTestId('chart-pointer')[0];

    await fireEvent(area, 'responderGrant', {
      nativeEvent: { locationX: 0, locationY: 50, pageX: 0, pageY: 50 },
    });
    await fireEvent(area, 'responderMove', {
      nativeEvent: { locationX: 100, locationY: 50, pageX: 100, pageY: 50 },
    });
    expect(screen.getByTestId('detail-scroll')).toHaveProp('scrollEnabled', false);
    // 같은 시점의 값을 모든 그래프가 함께 보여 준다
    expect(screen.getAllByTestId('chart-value')).toHaveLength(5);
    await fireEvent(area, 'responderRelease', {
      nativeEvent: { locationX: 100, locationY: 50, pageX: 100, pageY: 50 },
    });
    expect(screen.getByTestId('detail-scroll')).toHaveProp('scrollEnabled', true);
  });

  // 그래프 순서: 파워, 심박수, 속도, 케이던스, 고도(각 점 5개)
  test.each([0, 1, 2, 3, 4])(
    '%i번째 그래프를 끝까지 끌어도 진동은 그 그래프에서만, 같은 횟수로 울린다',
    async (chartIndex) => {
      // 진동 사이 최소 간격(32ms)을 넘기도록 부를 때마다 100ms씩 흐르게 한다
      let mockNow = Date.now();
      const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => (mockNow += 100));
      mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
      await renderScreen();
      await waitFor(() => expect(screen.getAllByTestId('chart-pointer')).toHaveLength(5));
      const area = screen.getAllByTestId('chart-pointer')[chartIndex];
      // 그래프 그림 폭 = 화면 폭 - 좌우 여백 32 - 세로축 글자 36. 점 5개라 4칸
      const step = (Dimensions.get('window').width - 32 - 36) / 4;
      const touch = (x: number) => ({
        nativeEvent: { locationX: x, locationY: 50, pageX: x, pageY: 50 },
      });

      await fireEvent(area, 'responderGrant', touch(0));
      for (const i of [1, 2, 3, 4]) await fireEvent(area, 'responderMove', touch(step * i));

      // 시작할 때 한 번(impact) + 점이 바뀐 3번(selection). 따라 움직인 다른 4개 그래프는 울리지 않는다
      expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
      expect(Haptics.selectionAsync).toHaveBeenCalledTimes(3);
      expect(screen.getAllByTestId('chart-value')).toHaveLength(5);
      expect(screen.getAllByTestId('chart-pointer-dot')).toHaveLength(5);

      await fireEvent(area, 'responderRelease', touch(step * 4));
      expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
      expect(Haptics.selectionAsync).toHaveBeenCalledTimes(3);
      nowSpy.mockRestore();
    },
  );

  test('불러오는 중에도 뒤로 가기 버튼이 있다', async () => {
    mockGetPostDetail.mockReturnValue(new Promise(() => {}));
    const { onBack } = await renderScreen();

    await userEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('POST_001이 아닌 에러 화면에도 뒤로 가기 버튼과 다시 시도가 있다', async () => {
    // 4xx는 다시 받지 않으니 바로 에러 화면이 뜬다
    mockGetPostDetail.mockRejectedValue(new ApiError(403, 'G001', 'GET detail'));
    const { onBack } = await renderScreen();

    expect(await screen.findByText('다시 시도')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('내 글이든 남의 글이든 작성자를 누르면 그 회원의 프로필 화면을 연다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    await userEvent.press(await screen.findByLabelText('제동은옵션 프로필 보기'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]',
      params: { userId: '7' },
    });
  });
});
