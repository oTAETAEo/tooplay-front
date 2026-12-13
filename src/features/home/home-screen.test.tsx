import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';
import { getMyProfile } from '@/shared/api/me';
import { getHasUnreadNotifications } from '@/shared/api/notifications';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getHomeFeed, likePost } from './api';
import { HomeScreen } from './home-screen';
import { makePage, makePost } from './test-utils/home-fixture';

const EMPTY_COUNTS = {
  statusMsg: null,
  followerCount: 0,
  followingCount: 0,
  friendCount: 0,
  galleryCount: 0,
  activityCount: 0,
};

jest.mock('./api', () => ({
  HOME_FEED_PAGE_SIZE: 20,
  getHomeFeed: jest.fn(),
  likePost: jest.fn(),
  unlikePost: jest.fn(),
}));
const mockGetHomeFeed = jest.mocked(getHomeFeed);
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useIsFocused: () => true }));
jest.mock('@/shared/api/me', () => ({
  ...jest.requireActual('@/shared/api/me'),
  getMyProfile: jest.fn(),
}));
const mockGetMyProfile = jest.mocked(getMyProfile);
// 훅이 같은 파일의 함수를 직접 불러서, 목으로 바꾼 함수를 부르는 훅으로 갈아 끼운다
jest.mock('@/shared/api/notifications', () => {
  const actual = jest.requireActual('@/shared/api/notifications');
  const { useQuery } = jest.requireActual('@tanstack/react-query');
  const getHasUnreadNotifications = jest.fn();
  return {
    ...actual,
    getHasUnreadNotifications,
    useHasUnreadNotifications: () =>
      useQuery({
        queryKey: actual.notificationKeys.hasUnread(),
        queryFn: getHasUnreadNotifications,
      }),
  };
});
const mockGetHasUnread = jest.mocked(getHasUnreadNotifications);
const mockLikePost = jest.mocked(likePost);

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

const render = (ui: ReactElement) => rntlRender(ui, { wrapper: Providers });

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockGetMyProfile.mockResolvedValue({ nickName: '나', profileImage: null, ...EMPTY_COUNTS });
  mockGetHasUnread.mockResolvedValue(false);
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('HomeScreen', () => {
  test('불러오는 동안 로딩을 보여 주고, 받으면 글을 보여 준다', async () => {
    // 바로 답하는 목은 기기 속도에 따라 render가 끝나기 전에 글이 그려져 로딩을 못 본다(CI에서 실패).
    // 응답을 붙잡아 두고 로딩을 확인한 뒤 응답을 보낸다.
    let respond: (page: ReturnType<typeof makePage>) => void = () => undefined;
    mockGetHomeFeed.mockReturnValueOnce(new Promise((resolve) => (respond = resolve)));
    await render(<HomeScreen />);

    expect(screen.getByLabelText('불러오는 중')).toBeOnTheScreen();

    respond(makePage([makePost()]));
    expect(await screen.findByText('제동은옵션')).toBeOnTheScreen();
  });

  test('불러오는 동안에도 위쪽 로고와 알림 버튼이 보인다', async () => {
    mockGetHomeFeed.mockReturnValueOnce(new Promise(() => {}));
    await render(<HomeScreen />);

    expect(screen.getByLabelText('불러오는 중')).toBeOnTheScreen();
    expect(screen.getByLabelText('TOOPLAY')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '알림' })).toBeOnTheScreen();
  });

  test('글이 없으면 빈 화면 문구를 보여 준다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([]));
    await render(<HomeScreen />);

    expect(await screen.findByText('아직 볼 글이 없어요')).toBeOnTheScreen();
  });

  test('실패하면 에러를 보여 주고, 다시 시도하면 다시 부른다', async () => {
    mockGetHomeFeed
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'GET /api/v2/post/home'))
      .mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen />);

    await userEvent.press(await screen.findByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('제동은옵션')).toBeOnTheScreen();
    expect(mockGetHomeFeed).toHaveBeenCalledTimes(2);
  });

  test('목록 끝에 닿으면 다음 페이지를 부른다', async () => {
    mockGetHomeFeed
      .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 0, true))
      .mockResolvedValueOnce(makePage([makePost({ id: 2 })], 1, false));
    await render(<HomeScreen />);
    await screen.findAllByText('제동은옵션');

    await fireEvent(screen.getByTestId('home-feed'), 'onEndReached');

    await waitFor(() => expect(mockGetHomeFeed).toHaveBeenLastCalledWith(1));
    await waitFor(() => expect(screen.getAllByTestId('post-item')).toHaveLength(2));
  });

  test('다음 페이지가 없으면 목록 끝에서 다시 부르지 않는다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()], 0, false));
    await render(<HomeScreen />);
    await screen.findByText('제동은옵션');

    await fireEvent(screen.getByTestId('home-feed'), 'onEndReached');

    expect(mockGetHomeFeed).toHaveBeenCalledTimes(1);
  });

  test('다음 페이지를 못 불러와도 이미 본 글은 그대로 두고 토스트로 알린다', async () => {
    mockGetHomeFeed
      .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 0, true))
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'GET /api/v2/post/home'));
    await render(<HomeScreen />);
    await screen.findByText('제동은옵션');

    await fireEvent(screen.getByTestId('home-feed'), 'onEndReached');

    expect(
      await screen.findByText('인터넷 연결을 확인해 주세요', { exact: false }),
    ).toBeOnTheScreen();
    expect(screen.getAllByTestId('post-item')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  });

  test('같은 글이 두 페이지에 걸쳐 오면 한 번만 보인다', async () => {
    mockGetHomeFeed
      .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 0, true))
      .mockResolvedValueOnce(makePage([makePost({ id: 1 }), makePost({ id: 2 })], 1, false));
    await render(<HomeScreen />);
    await screen.findByText('제동은옵션');

    await fireEvent(screen.getByTestId('home-feed'), 'onEndReached');

    await waitFor(() => expect(mockGetHomeFeed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getAllByTestId('post-item')).toHaveLength(2));
  });

  test('글을 빠르게 여러 번 눌러도 상세 화면은 한 번만 연다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost({ id: 7 })]));
    await render(<HomeScreen />);
    const title = await screen.findByText('Great Ride! 나의 주행은 오늘도 진화를 거듭한다');

    await fireEvent.press(title);
    await fireEvent.press(title);
    await fireEvent.press(title);

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '7' },
    });
  });

  test('좋아요가 실패하면 토스트로 알린다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    mockLikePost.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'POST like'));
    await render(<HomeScreen />);

    await userEvent.press(await screen.findByRole('button', { name: '좋아요' }));

    expect(
      await screen.findByText('인터넷 연결을 확인해 주세요', { exact: false }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '좋아요' })).toBeOnTheScreen();
  });

  test('위쪽에 로고와 알림 버튼이 있다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen />);

    expect(await screen.findByLabelText('TOOPLAY')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '알림' })).toBeOnTheScreen();
  });

  test('알림 버튼을 누르면 알림 화면을 연다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen />);

    await userEvent.press(await screen.findByRole('button', { name: '알림' }));
    expect(router.push).toHaveBeenCalledWith('/notifications');
  });

  test('안 읽은 알림이 있으면 종에 점이 보이고 접근성 이름에 새 알림이 있다고 알린다', async () => {
    mockGetHasUnread.mockResolvedValue(true);
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen />);

    expect(await screen.findByRole('button', { name: '알림, 새 알림 있음' })).toBeOnTheScreen();
    expect(screen.getByTestId('notifications-dot')).toBeOnTheScreen();
  });

  test('안 읽은 알림이 없으면 점이 없다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen />);

    await screen.findByText('제동은옵션');
    await waitFor(() => expect(mockGetHasUnread).toHaveBeenCalled());
    expect(screen.queryByTestId('notifications-dot')).toBeNull();
  });

  test('내 글이든 남의 글이든 작성자를 누르면 그 회원의 프로필 화면을 연다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen />);

    await userEvent.press(await screen.findByLabelText('제동은옵션 프로필 보기'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]',
      params: { userId: '7' },
    });
  });

  test('맨 위 글의 동영상만 소리 없이 재생하고, 소리를 켜면 피드 전체에 적용된다', async () => {
    const players: { source: unknown; muted: boolean; play: jest.Mock }[] =
      jest.requireMock('expo-video').__players;
    players.splice(0);
    const video = (id: number) => ({
      id,
      url: `https://cdn.test/${id}.mp4`,
      thumbnailUrl: null,
      type: 'VIDEO' as const,
    });
    mockGetHomeFeed.mockResolvedValueOnce(
      makePage([makePost({ id: 1, media: [video(11)] }), makePost({ id: 2, media: [video(21)] })]),
    );
    await render(<HomeScreen />);

    await screen.findByRole('button', { name: '소리 켜기' });
    const first = players.find((player) => player.source === 'https://cdn.test/11.mp4')!;
    const second = players.find((player) => player.source === 'https://cdn.test/21.mp4')!;
    // 바로 다음 글은 플레이어만 만들어 미리 받아 두고 재생하지 않는다
    expect(first.play).toHaveBeenCalled();
    expect(second.play).not.toHaveBeenCalled();
    expect(first.muted).toBe(true);

    await userEvent.press(screen.getByRole('button', { name: '소리 켜기' }));

    expect(first.muted).toBe(false);
    expect(second.muted).toBe(false);
    expect(screen.getByRole('button', { name: '소리 끄기' })).toBeOnTheScreen();
  });

  test('재생 중인 동영상을 누르면 글 상세로 가지 않고 멈춘다', async () => {
    const players: { source: unknown; pause: jest.Mock }[] =
      jest.requireMock('expo-video').__players;
    players.splice(0);
    mockGetHomeFeed.mockResolvedValueOnce(
      makePage([
        makePost({
          id: 1,
          media: [{ id: 11, url: 'https://cdn.test/11.mp4', thumbnailUrl: null, type: 'VIDEO' }],
        }),
      ]),
    );
    await render(<HomeScreen />);

    await userEvent.press(await screen.findByRole('button', { name: '일시 정지' }));

    expect(router.push).not.toHaveBeenCalled();
    expect(players[0]!.pause).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '재생' })).toBeOnTheScreen();
  });
});
