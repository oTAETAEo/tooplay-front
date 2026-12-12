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
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
jest.mock('@/shared/api/me', () => ({
  ...jest.requireActual('@/shared/api/me'),
  getMyProfile: jest.fn(),
}));
const mockGetMyProfile = jest.mocked(getMyProfile);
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
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('HomeScreen', () => {
  test('불러오는 동안 로딩을 보여 주고, 받으면 글을 보여 준다', async () => {
    // 바로 답하는 목은 기기 속도에 따라 render가 끝나기 전에 글이 그려져 로딩을 못 본다(CI에서 실패).
    // 응답을 붙잡아 두고 로딩을 확인한 뒤 응답을 보낸다.
    let respond: (page: ReturnType<typeof makePage>) => void = () => undefined;
    mockGetHomeFeed.mockReturnValueOnce(new Promise((resolve) => (respond = resolve)));
    await render(<HomeScreen myUserId={1} />);

    expect(screen.getByLabelText('불러오는 중')).toBeOnTheScreen();

    respond(makePage([makePost()]));
    expect(await screen.findByText('제동은옵션')).toBeOnTheScreen();
  });

  test('불러오는 동안에도 위쪽 로고와 알림 버튼이 보인다', async () => {
    mockGetHomeFeed.mockReturnValueOnce(new Promise(() => {}));
    await render(<HomeScreen myUserId={1} />);

    expect(screen.getByLabelText('불러오는 중')).toBeOnTheScreen();
    expect(screen.getByLabelText('TOOPLAY')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '알림' })).toBeOnTheScreen();
  });

  test('글이 없으면 빈 화면 문구를 보여 준다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([]));
    await render(<HomeScreen myUserId={1} />);

    expect(await screen.findByText('아직 볼 글이 없어요')).toBeOnTheScreen();
  });

  test('실패하면 에러를 보여 주고, 다시 시도하면 다시 부른다', async () => {
    mockGetHomeFeed
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'GET /api/v2/post/home'))
      .mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen myUserId={1} />);

    await userEvent.press(await screen.findByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('제동은옵션')).toBeOnTheScreen();
    expect(mockGetHomeFeed).toHaveBeenCalledTimes(2);
  });

  test('목록 끝에 닿으면 다음 페이지를 부른다', async () => {
    mockGetHomeFeed
      .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 0, true))
      .mockResolvedValueOnce(makePage([makePost({ id: 2 })], 1, false));
    await render(<HomeScreen myUserId={1} />);
    await screen.findAllByText('제동은옵션');

    await fireEvent(screen.getByTestId('home-feed'), 'onEndReached');

    await waitFor(() => expect(mockGetHomeFeed).toHaveBeenLastCalledWith(1));
    await waitFor(() => expect(screen.getAllByTestId('post-item')).toHaveLength(2));
  });

  test('다음 페이지가 없으면 목록 끝에서 다시 부르지 않는다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()], 0, false));
    await render(<HomeScreen myUserId={1} />);
    await screen.findByText('제동은옵션');

    await fireEvent(screen.getByTestId('home-feed'), 'onEndReached');

    expect(mockGetHomeFeed).toHaveBeenCalledTimes(1);
  });

  test('다음 페이지를 못 불러와도 이미 본 글은 그대로 두고 토스트로 알린다', async () => {
    mockGetHomeFeed
      .mockResolvedValueOnce(makePage([makePost({ id: 1 })], 0, true))
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'GET /api/v2/post/home'));
    await render(<HomeScreen myUserId={1} />);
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
    await render(<HomeScreen myUserId={1} />);
    await screen.findByText('제동은옵션');

    await fireEvent(screen.getByTestId('home-feed'), 'onEndReached');

    await waitFor(() => expect(mockGetHomeFeed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getAllByTestId('post-item')).toHaveLength(2));
  });

  test('글을 빠르게 여러 번 눌러도 상세 화면은 한 번만 연다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost({ id: 7 })]));
    await render(<HomeScreen myUserId={1} />);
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
    await render(<HomeScreen myUserId={1} />);

    await userEvent.press(await screen.findByRole('button', { name: '좋아요' }));

    expect(
      await screen.findByText('인터넷 연결을 확인해 주세요', { exact: false }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '좋아요' })).toBeOnTheScreen();
  });

  test('위쪽에 로고와 알림 버튼이 있다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen myUserId={1} />);

    expect(await screen.findByLabelText('TOOPLAY')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '알림' })).toBeOnTheScreen();
  });

  test('내 글이면 작성자를 눌러 내 프로필 탭으로 간다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen myUserId={7} />);

    await userEvent.press(await screen.findByLabelText('제동은옵션 프로필 보기'));

    expect(router.navigate).toHaveBeenCalledWith('/profile');
  });

  test('남의 글이면 작성자를 누를 수 없다', async () => {
    mockGetHomeFeed.mockResolvedValueOnce(makePage([makePost()]));
    await render(<HomeScreen myUserId={1} />);

    await screen.findByText('제동은옵션');
    expect(screen.queryByLabelText('제동은옵션 프로필 보기')).not.toBeOnTheScreen();
  });
});
