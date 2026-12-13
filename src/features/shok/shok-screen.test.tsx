import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { router, useIsFocused, usePathname } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';
import type { ReactElement, ReactNode } from 'react';

import { followUser } from '@/shared/api/follow';
import { setupI18n } from '@/shared/i18n';
import { getMediaSheetTop } from '@/shared/lib/media-sheet';
import { colors } from '@/shared/theme/tokens';
import { ToastProvider } from '@/shared/ui';

import { getShokFeed } from './api';
import { ShokScreen } from './shok-screen';
import { makeShokPage, makeShokPost } from './test-utils/shok-fixture';
import type { ShokFeedPage } from './types';

jest.mock('./api', () => ({
  SHOK_FEED_PAGE_SIZE: 20,
  getShokFeed: jest.fn(),
}));
jest.mock('@/shared/api/post-actions', () => ({
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  recordPostView: jest.fn(),
}));
jest.mock('@/shared/api/follow', () => ({
  ...jest.requireActual('@/shared/api/follow'),
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
}));
const mockGetShokFeed = jest.mocked(getShokFeed);
const mockFollowUser = jest.mocked(followUser);
const mockSetParentOptions = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: jest.fn(),
  usePathname: jest.fn(),
  useNavigation: () => ({ getParent: () => ({ setOptions: mockSetParentOptions }) }),
}));
const mockUseIsFocused = jest.mocked(useIsFocused);
const mockUsePathname = jest.mocked(usePathname);

type FakePlayer = { source: string; muted: boolean; play: jest.Mock; pause: jest.Mock };
const players: FakePlayer[] = jest.requireMock('expo-video').__players;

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

/** 목록은 차지한 높이를 안 뒤에 그린다. 테스트에는 레이아웃이 없어 직접 알려 준다 */
async function renderLaidOut(myUserId: number | null = 1) {
  await render(<ShokScreen myUserId={myUserId} />);
  fireEvent(screen.getByTestId('shok-screen'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 700 } },
  });
}

const video = (id: number) => ({
  id,
  url: `https://cdn.test/${id}.mp4`,
  thumbnailUrl: `https://cdn.test/${id}.jpg`,
  type: 'VIDEO' as const,
});

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  players.splice(0);
  mockUseIsFocused.mockReturnValue(true);
  mockUsePathname.mockReturnValue('/shok');
});
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  getMediaSheetTop().set(Infinity);
});

describe('ShokScreen', () => {
  test('보이는 첫 글의 동영상만 소리를 켠 채 재생한다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(
      makeShokPage([
        makeShokPost({ id: 1, media: [video(11)] }),
        makeShokPost({ id: 2, media: [video(22)] }),
      ]),
    );
    await renderLaidOut();

    await waitFor(() =>
      expect(players.find((p) => p.source.includes('11'))?.play).toHaveBeenCalled(),
    );
    expect(players.find((p) => p.source.includes('11'))?.muted).toBe(false);
    const others = players.filter((p) => !p.source.includes('11'));
    others.forEach((p) => expect(p.play).not.toHaveBeenCalled());
  });

  test('탭을 벗어나면 재생하지 않음', async () => {
    mockUseIsFocused.mockReturnValue(false);
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ media: [video(11)] })]));
    await renderLaidOut();

    await screen.findAllByTestId('video-view');
    expect(players[0]?.play).not.toHaveBeenCalled();
  });

  test('소리 버튼은 없다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ media: [video(11)] })]));
    await renderLaidOut();
    await screen.findAllByTestId('video-view');

    expect(screen.queryByRole('button', { name: '소리 켜기' })).toBeNull();
    expect(screen.queryByRole('button', { name: '소리 끄기' })).toBeNull();
  });

  test('동영상을 누르면 멈추고 다시 누르면 이어서 튼다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ media: [video(11)] })]));
    await renderLaidOut();
    await waitFor(() => expect(players[0]?.play).toHaveBeenCalledTimes(1));

    await userEvent.press(screen.getByRole('button', { name: '일시 정지' }));
    expect(players[0]?.pause).toHaveBeenCalled();

    await userEvent.press(screen.getByRole('button', { name: '재생' }));
    expect(players[0]?.play).toHaveBeenCalledTimes(2);
  });

  test('쇽을 보다가 다른 화면이 덮으면 멈춘다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ media: [video(11)] })]));
    await renderLaidOut();
    await waitFor(() => expect(players[0]?.play).toHaveBeenCalledTimes(1));

    mockUseIsFocused.mockReturnValue(false);
    mockUsePathname.mockReturnValue('/post/1');
    await screen.rerender(<ShokScreen myUserId={1} />);

    expect(players[0]?.pause).toHaveBeenCalled();
  });

  test('댓글 시트를 열어도 뒤의 동영상은 계속 재생한다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ media: [video(11)] })]));
    await renderLaidOut();
    await waitFor(() => expect(players[0]?.play).toHaveBeenCalledTimes(1));

    mockUseIsFocused.mockReturnValue(false);
    mockUsePathname.mockReturnValue('/post/1/comments');
    await screen.rerender(<ShokScreen myUserId={1} />);

    expect(players[0]?.pause).not.toHaveBeenCalled();
  });

  test('댓글 버튼은 미디어 위 시트로 연다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ id: 5 })]));
    await renderLaidOut();

    await userEvent.press(await screen.findByRole('button', { name: '댓글' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/comments',
      params: { postId: '5', authorId: '7', authorName: '제동은옵션', overMedia: '1' },
    });
  });

  test('⋮ 버튼은 글 메뉴 시트를 연다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ id: 5 })]));
    await renderLaidOut();

    await userEvent.press(await screen.findByRole('button', { name: '더 보기 메뉴' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/menu',
      params: { postId: '5', authorId: '7' },
    });
  });

  test('댓글 시트가 없으면 미디어를 화면 가득 그린다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost()]));
    await renderLaidOut();

    const frame = await screen.findByTestId('shok-media-frame');
    expect(frame).toHaveStyle({ transform: [{ translateY: 0 }, { scale: 1 }] });
    expect(screen.getByTestId('shok-overlay')).toHaveStyle({ opacity: 1 });
  });

  test('댓글 시트가 올라오면 미디어를 시트 위에 맞게 줄이고 버튼과 글자를 숨긴다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost()]));
    // 테스트의 안전 영역 위쪽은 0이라 미디어는 0 ~ 350에 맞춰진다(목록 높이 700의 절반)
    getMediaSheetTop().set(350);
    await renderLaidOut();

    const frame = await screen.findByTestId('shok-media-frame');
    expect(frame).toHaveStyle({ transform: [{ translateY: -175 }, { scale: 0.5 }] });
    expect(screen.getByTestId('shok-overlay')).toHaveStyle({ opacity: 0 });
  });

  test('앱이 백그라운드에서 돌아오면 다시 재생한다', async () => {
    let onChange: (state: AppStateStatus) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementationOnce((_, handler) => {
      onChange = handler as (state: AppStateStatus) => void;
      return { remove: jest.fn() };
    });
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ media: [video(11)] })]));
    await renderLaidOut();
    await waitFor(() => expect(players[0]?.play).toHaveBeenCalledTimes(1));

    await act(async () => onChange('background'));
    expect(players[0]?.pause).toHaveBeenCalled();
    await act(async () => onChange('active'));

    expect(players[0]?.play).toHaveBeenCalledTimes(2);
  });

  test('다음 페이지를 받는 동안 목록 끝에 아무것도 붙이지 않아 글이 한 장에 맞게 멈춘다', async () => {
    mockGetShokFeed
      .mockResolvedValueOnce(makeShokPage([makeShokPost({ id: 1 })], 0, true))
      .mockReturnValueOnce(new Promise<ShokFeedPage>(() => undefined));
    await renderLaidOut();
    const list = await screen.findByTestId('shok-feed');

    await act(async () => fireEvent(list, 'endReached'));

    expect(await screen.findByTestId('shok-next-page')).toBeOnTheScreen();
    expect(screen.getByTestId('shok-feed').props.ListFooterComponent).toBeFalsy();
  });

  test('쇽이 보일 때만 상태 표시줄 글자를 흰색으로 한다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost()]));
    await renderLaidOut();
    await screen.findByText('제동은옵션');
    expect(mockSetParentOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'light' });

    mockUseIsFocused.mockReturnValue(false);
    mockUsePathname.mockReturnValue('/');
    await screen.rerender(<ShokScreen myUserId={1} />);

    expect(mockSetParentOptions).toHaveBeenLastCalledWith({ statusBarStyle: 'auto' });
  });

  test('같은 id 글은 한 번만', async () => {
    mockGetShokFeed.mockResolvedValueOnce(
      makeShokPage([makeShokPost({ id: 1 }), makeShokPost({ id: 1 }), makeShokPost({ id: 2 })]),
    );
    await renderLaidOut();

    await waitFor(() => expect(screen.getByTestId('shok-feed').props.data).toHaveLength(2));
  });

  test('내 글은 팔로우 버튼 없음', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost()]));
    await renderLaidOut(7);

    await screen.findByText('제동은옵션');
    expect(screen.queryByRole('button', { name: '팔로우' })).toBeNull();
  });

  test('내 글이든 남의 글이든 작성자를 누르면 그 회원의 프로필 화면을 연다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost()]));
    await renderLaidOut(1);

    await userEvent.press(await screen.findByLabelText('제동은옵션 프로필 보기'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]',
      params: { userId: '7' },
    });
  });

  test('팔로우를 누르면 바로 팔로잉으로 바뀐다', async () => {
    mockFollowUser.mockResolvedValueOnce({ targetUserId: 7 });
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost()]));
    await renderLaidOut();

    await userEvent.press(await screen.findByRole('button', { name: '팔로우' }));

    expect(mockFollowUser).toHaveBeenCalledWith(7);
    expect(await screen.findByRole('button', { name: '팔로잉' })).toBeOnTheScreen();
  });

  test('본문 아래에 운동 기록 줄(거리 · 획득고도 · 칼로리 · 기기)을 흰 글자로 보이고, 누르면 글 상세를 연다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(
      makeShokPage([
        makeShokPost({ id: 5, stats: { distanceKm: 42.5, elevGainM: 168, caloriesCal: 980 } }),
      ]),
    );
    await renderLaidOut();

    expect(await screen.findByLabelText('거리 42.5km')).toBeOnTheScreen();
    expect(screen.getByLabelText('획득고도 168m')).toBeOnTheScreen();
    expect(screen.getByLabelText('칼로리 980Cal')).toBeOnTheScreen();
    expect(screen.getByText('Garmin Edge 840')).toHaveStyle({ color: colors.light.mediaText });

    await userEvent.press(screen.getByTestId('workout-stats'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '5' },
    });
  });

  test('운동 기록도 기기도 없으면 기록 줄을 숨긴다(백엔드가 stats를 주기 전 응답 포함)', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ dataSource: null })]));
    await renderLaidOut();

    await screen.findByText('제동은옵션');
    expect(screen.queryByTestId('workout-stats')).toBeNull();
  });

  test('social이 null이면 수는 0이고 공유 버튼이 없다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ social: null })]));
    await renderLaidOut();

    await screen.findByText('제동은옵션');
    expect(screen.getAllByText('0')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: '공유하기' })).toBeNull();
  });

  test('제목을 누르면 글 상세를 연다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ id: 5 })]));
    await renderLaidOut();

    await userEvent.press(await screen.findByText('Today 2026-01-01'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '5' },
    });
  });

  test('처음 불러오는 동안 잠깐은 비워 두었다가, 길어지면 글 배치를 닮은 뼈대를 보인다', async () => {
    mockGetShokFeed.mockReturnValue(new Promise<ShokFeedPage>(() => undefined));
    await renderLaidOut();

    // 바로 오는 경우에 뼈대가 번쩍이지 않도록 잠깐은 아무것도 그리지 않는다
    expect(screen.queryByTestId('shok-skeleton')).toBeNull();
    const skeleton = await screen.findByTestId('shok-skeleton');
    // 화면 낭독기에는 뼈대 하나하나가 아니라 "불러오는 중" 하나로 읽힌다
    expect(skeleton).toHaveAccessibleName('불러오는 중');
    expect(skeleton).toHaveProp('accessibilityRole', 'progressbar');
  });

  test('곧바로 받으면 뼈대 없이 글을 보인다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ id: 1 })]));
    await renderLaidOut();

    expect(await screen.findByTestId('shok-feed')).toBeOnTheScreen();
    expect(screen.queryByTestId('shok-skeleton')).toBeNull();
  });

  test('뼈대가 보인 뒤 글이 오면 뼈대를 걷고 글을 보인다', async () => {
    let resolvePage: (page: ShokFeedPage) => void = () => undefined;
    mockGetShokFeed.mockReturnValueOnce(new Promise((resolve) => (resolvePage = resolve)));
    await renderLaidOut();
    await screen.findByTestId('shok-skeleton');

    await act(async () => resolvePage(makeShokPage([makeShokPost({ id: 1 })])));

    expect(await screen.findByTestId('shok-feed')).toBeOnTheScreen();
    expect(screen.queryByTestId('shok-skeleton')).toBeNull();
  });

  test('글이 없으면 빈 화면을 보여 준다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([]));
    await renderLaidOut();

    expect(await screen.findByText('아직 볼 쇽이 없어요')).toBeOnTheScreen();
  });
});
