import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { router, useIsFocused } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';

import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { followUser, getShokFeed } from './api';
import { ShokScreen } from './shok-screen';
import { makeShokPage, makeShokPost } from './test-utils/shok-fixture';

jest.mock('./api', () => ({
  SHOK_FEED_PAGE_SIZE: 20,
  getShokFeed: jest.fn(),
  likePost: jest.fn(),
  unlikePost: jest.fn(),
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
}));
const mockGetShokFeed = jest.mocked(getShokFeed);
const mockFollowUser = jest.mocked(followUser);
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useIsFocused: jest.fn() }));
const mockUseIsFocused = jest.mocked(useIsFocused);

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
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('ShokScreen', () => {
  test('보이는 첫 글의 동영상만 소리 없이 재생한다', async () => {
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
    expect(players.find((p) => p.source.includes('11'))?.muted).toBe(true);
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

  test('소리 버튼을 누르면 동영상 소리가 켜진다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost({ media: [video(11)] })]));
    await renderLaidOut();
    await screen.findAllByTestId('video-view');

    await userEvent.press(screen.getByRole('button', { name: '소리 켜기' }));

    expect(players[0]?.muted).toBe(false);
    expect(screen.getByRole('button', { name: '소리 끄기' })).toBeOnTheScreen();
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

  test('팔로우를 누르면 바로 팔로잉으로 바뀐다', async () => {
    mockFollowUser.mockResolvedValueOnce({ targetUserId: 7 });
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([makeShokPost()]));
    await renderLaidOut();

    await userEvent.press(await screen.findByRole('button', { name: '팔로우' }));

    expect(mockFollowUser).toHaveBeenCalledWith(7);
    expect(await screen.findByRole('button', { name: '팔로잉' })).toBeOnTheScreen();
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

  test('글이 없으면 빈 화면을 보여 준다', async () => {
    mockGetShokFeed.mockResolvedValueOnce(makeShokPage([]));
    await renderLaidOut();

    expect(await screen.findByText('아직 볼 쇽이 없어요')).toBeOnTheScreen();
  });
});
