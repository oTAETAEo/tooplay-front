import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';

import { api, ApiError } from '@/shared/api/client';
import type { ShokTile, ShokTilePage } from '@/shared/api/shok-tiles';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { addRecentSearch, deleteRecentSearch, getRecentSearches, searchUsers } from './api';
import { SearchScreen } from './search-screen';
import type { RecentSearchPage, SearchUser, UserSearchPage } from './types';

// 화면이 다시 보이는 것을 흉내 낸다. 처음 그릴 때 한 번 부르고(첫 포커스), 테스트가 mockFocusAgain()으로 또 부른다.
let mockFocusEffect: (() => void) | undefined;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { push: jest.fn(), setParams: jest.fn() },
    useFocusEffect: (effect: () => void) => {
      mockFocusEffect = effect;
      useEffect(() => effect(), [effect]);
    },
  };
});
jest.mock('./api', () => ({
  USER_SEARCH_PAGE_SIZE: 20,
  searchUsers: jest.fn(),
  getRecentSearches: jest.fn(),
  addRecentSearch: jest.fn(),
  deleteRecentSearch: jest.fn(),
  clearRecentSearches: jest.fn(),
}));
// 격자 목록(둘러보기, 쇽 검색)은 shared/api가 클라이언트로 부른다. 경로로 나눠 준다.
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  api: { get: jest.fn() },
}));
const mockApiGet = jest.mocked(api.get);
const mockSearchUsers = jest.mocked(searchUsers);
const mockGetRecent = jest.mocked(getRecentSearches);
const mockAddRecent = jest.mocked(addRecentSearch);
const mockDeleteRecent = jest.mocked(deleteRecentSearch);

const EXPLORE_PATH = '/api/v1/post/shok/explore';
const SEARCH_PATH = '/api/v1/post/shok/search';

function tile(postId: number): ShokTile {
  return {
    postId,
    viewCount: 10,
    previewMedia: {
      mediaId: postId,
      type: 'VIDEO',
      previewUrl: 'https://img/x.jpg',
      videoUrl: null,
    },
  };
}

function tilePage(ids: number[], nextCursor: string | null = null): ShokTilePage {
  return { posts: ids.map(tile), nextCursor, hasNext: nextCursor !== null };
}

const minji: SearchUser = {
  userId: 7,
  nickName: '민지',
  profileImage: null,
  statusMsg: null,
  followStatus: 'FOLLOWING',
};

const recentPage: RecentSearchPage = {
  items: [
    { recentId: 11, searchedAt: '2026-12-12T00:00:00Z', type: 'USER', user: minji },
    { recentId: 12, searchedAt: '2026-12-11T00:00:00Z', type: 'KEYWORD', keyword: 'hiking' },
  ],
  nextCursor: null,
  hasNext: false,
};

const userPage: UserSearchPage = { users: [minji], nextCursor: null, hasNext: false };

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

const searchInput = () => screen.getByLabelText('검색');

/** 쇽 검색을 그 검색어로 불렀는지 */
const searchedShoks = (keyword: string) =>
  mockApiGet.mock.calls.some(
    ([path, options]) =>
      path === SEARCH_PATH &&
      (options as { params: { keyword: string } }).params.keyword === keyword,
  );

const mockFocusAgain = () => act(() => mockFocusEffect?.());

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockApiGet.mockImplementation(async (path: string, options?: object) => {
    const params = (options as { params?: { cursor?: string } } | undefined)?.params;
    if (path === EXPLORE_PATH) return params?.cursor ? tilePage([8]) : tilePage([5, 6], 'c2');
    if (path === SEARCH_PATH) return tilePage([9]);
    throw new Error(`unexpected ${path}`);
  });
  mockGetRecent.mockResolvedValue(recentPage);
  mockSearchUsers.mockResolvedValue(userPage);
  mockAddRecent.mockResolvedValue(undefined);
  mockDeleteRecent.mockResolvedValue(undefined);
});
afterEach(() => {
  jest.useRealTimers();
  clients.splice(0).forEach((client) => client.clear());
});

describe('SearchScreen', () => {
  test('처음에는 둘러보기 격자를 보이고, 최근 검색과 쇽 검색은 부르지 않는다', async () => {
    await render(<SearchScreen />);

    expect(await screen.findByTestId('shok-tile-5')).toBeOnTheScreen();
    expect(screen.getByTestId('shok-tile-6')).toBeOnTheScreen();
    expect(mockGetRecent).not.toHaveBeenCalled();
    expect(mockApiGet).not.toHaveBeenCalledWith(SEARCH_PATH, expect.anything());
  });

  test('둘러보기 끝에 닿으면 다음 쪽을 받아 붙인다', async () => {
    await render(<SearchScreen />);
    await screen.findByTestId('shok-tile-5');

    await fireEvent(screen.getByTestId('explore-grid'), 'onEndReached');

    expect(await screen.findByTestId('shok-tile-8')).toBeOnTheScreen();
    expect(mockApiGet).toHaveBeenCalledWith(EXPLORE_PATH, {
      params: { cursor: 'c2', size: 30 },
    });
  });

  test('검색창을 누르면 최근 검색과 줄, 취소가 보인다', async () => {
    await render(<SearchScreen />);
    await screen.findByTestId('shok-tile-5');

    await fireEvent(searchInput(), 'focus');

    expect(await screen.findByText('최근 검색')).toBeOnTheScreen();
    expect(await screen.findByText('민지')).toBeOnTheScreen();
    expect(screen.getByText('hiking')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '취소' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '저장됨' })).toBeNull();
  });

  test('최근 검색이 없으면 빈 화면 문구를 보인다', async () => {
    mockGetRecent.mockResolvedValue({ items: [], nextCursor: null, hasNext: false });
    await render(<SearchScreen />);

    await fireEvent(searchInput(), 'focus');

    expect(await screen.findByText('최근 검색 내역이 없어요')).toBeOnTheScreen();
  });

  test('최근 검색의 X는 그 줄의 recentId로 지운다', async () => {
    // 지운 뒤 다시 받는 목록에서도 빠지게 서버 목록을 흉내 낸다
    let items = recentPage.items;
    mockGetRecent.mockImplementation(async () => ({ ...recentPage, items }));
    mockDeleteRecent.mockImplementation(async (recentId) => {
      items = items.filter((item) => item.recentId !== recentId);
    });
    const events = userEvent.setup();
    await render(<SearchScreen />);
    await fireEvent(searchInput(), 'focus');
    await screen.findByText('hiking');

    const [userRemove, keywordRemove] = screen.getAllByRole('button', { name: '검색 기록 지우기' });
    await events.press(keywordRemove);
    expect(mockDeleteRecent).toHaveBeenLastCalledWith(12, expect.anything());
    await waitFor(() => expect(screen.queryByText('hiking')).toBeNull());

    await events.press(userRemove);
    expect(mockDeleteRecent).toHaveBeenLastCalledWith(11, expect.anything());
  });

  test('최근 검색 지우기에 실패하면 토스트를 보인다', async () => {
    mockDeleteRecent.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'boom'));
    const events = userEvent.setup();
    await render(<SearchScreen />);
    await fireEvent(searchInput(), 'focus');
    await screen.findByText('hiking');

    await events.press(screen.getAllByRole('button', { name: '검색 기록 지우기' })[1]);

    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    expect(await screen.findByText('hiking')).toBeOnTheScreen();
  });

  test('모두 보기를 누르면 최근 검색 전체 화면을 연다', async () => {
    await render(<SearchScreen />);
    await fireEvent(searchInput(), 'focus');

    await userEvent.setup().press(await screen.findByRole('button', { name: '모두 보기' }));

    expect(router.push).toHaveBeenCalledWith('/search/recent');
  });

  test('최근 검색어를 누르면 검색창에 넣고 쇽 결과를 보이며 다시 남긴다', async () => {
    await render(<SearchScreen />);
    await fireEvent(searchInput(), 'focus');

    await userEvent.setup().press(await screen.findByRole('button', { name: 'hiking' }));

    expect(await screen.findByTestId('shok-tile-9')).toBeOnTheScreen();
    expect(searchedShoks('hiking')).toBe(true);
    expect(searchInput()).toHaveDisplayValue('hiking');
    expect(mockAddRecent).toHaveBeenCalledWith(
      { type: 'KEYWORD', keyword: 'hiking' },
      expect.anything(),
    );
  });

  test('글자를 치면 300ms 뒤에 사람을 찾고, 사람을 누르면 최근 검색에 남기고 프로필을 연다', async () => {
    jest.useFakeTimers();
    const events = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await render(<SearchScreen />);

    await events.type(searchInput(), 'mi');
    await act(async () => {
      jest.advanceTimersByTime(299);
    });
    expect(mockSearchUsers).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(mockSearchUsers).toHaveBeenCalledWith('mi', undefined);

    await events.press(await screen.findByRole('button', { name: '민지' }));

    expect(mockAddRecent).toHaveBeenCalledWith({ type: 'USER', userId: 7 }, expect.anything());
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]',
      params: { userId: '7' },
    });
  });

  test('사람 결과가 없으면 검색 결과 없음 문구를 보인다', async () => {
    mockSearchUsers.mockResolvedValue({ users: [], nextCursor: null, hasNext: false });
    await render(<SearchScreen />);

    await userEvent.setup().type(searchInput(), 'zz');

    expect(await screen.findByText('검색 결과가 없어요')).toBeOnTheScreen();
  });

  test('글자를 모두 지우면 최근 검색으로 돌아간다', async () => {
    const events = userEvent.setup();
    await render(<SearchScreen />);

    await events.type(searchInput(), 'mi');
    expect(await screen.findByRole('button', { name: '민지' })).toBeOnTheScreen();
    expect(screen.queryByText('최근 검색')).toBeNull();

    await events.clear(searchInput());

    expect(await screen.findByText('최근 검색')).toBeOnTheScreen();
  });

  test('키보드 검색을 누르면 그 검색어로 쇽을 찾고 최근 검색에 남긴다', async () => {
    await render(<SearchScreen />);

    await userEvent.setup().type(searchInput(), ' run ', { submitEditing: true });

    expect(await screen.findByTestId('shok-tile-9')).toBeOnTheScreen();
    expect(searchedShoks('run')).toBe(true);
    expect(mockAddRecent).toHaveBeenCalledWith(
      { type: 'KEYWORD', keyword: 'run' },
      expect.anything(),
    );
    // 결과 격자에서도 취소가 남는다
    expect(screen.getByRole('button', { name: '취소' })).toBeOnTheScreen();
  });

  test('공백과 #만 있으면 키보드 검색을 눌러도 아무것도 부르지 않는다', async () => {
    await render(<SearchScreen />);
    await screen.findByTestId('shok-tile-5');

    await userEvent.setup().type(searchInput(), '  #', { submitEditing: true });

    expect(mockApiGet).not.toHaveBeenCalledWith(SEARCH_PATH, expect.anything());
    expect(mockAddRecent).not.toHaveBeenCalled();
  });

  test('쇽 결과에서 검색창을 다시 누르면 검색어 그대로 계정 결과를 보인다', async () => {
    const events = userEvent.setup();
    await render(<SearchScreen />);
    await events.type(searchInput(), 'mi', { submitEditing: true });
    await screen.findByTestId('shok-tile-9');

    await fireEvent(searchInput(), 'focus');

    expect(await screen.findByRole('button', { name: '민지' })).toBeOnTheScreen();
    expect(searchInput()).toHaveDisplayValue('mi');
  });

  test('취소하면 둘러보기로 돌아오고, 늦게 온 사람 결과는 보이지 않는다', async () => {
    let respond: (page: UserSearchPage) => void = () => undefined;
    mockSearchUsers.mockReturnValue(new Promise((resolve) => (respond = resolve)));
    const events = userEvent.setup();
    await render(<SearchScreen />);
    await screen.findByTestId('shok-tile-5');

    await events.type(searchInput(), 'mi');
    await waitFor(() => expect(mockSearchUsers).toHaveBeenCalled());

    await events.press(screen.getByRole('button', { name: '취소' }));
    // TanStack Query는 받은 결과를 다음 틱(setTimeout 0)에 알린다. 그 알림까지 기다린 뒤 확인한다
    await act(async () => {
      respond(userPage);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(screen.getByTestId('shok-tile-5')).toBeVisible();
    expect(searchInput()).toHaveDisplayValue('');
    expect(screen.queryByText('민지')).toBeNull();
    expect(screen.getByRole('button', { name: '저장됨' })).toBeOnTheScreen();
  });

  test('둘러보기 칸을 누르면 그 글로 이어 보기를 연다', async () => {
    await render(<SearchScreen />);

    await userEvent.setup().press(await screen.findByTestId('shok-tile-5'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/shok/[postId]',
      params: { postId: '5' },
    });
  });

  test('쇽 결과 칸을 누르면 검색어와 함께 이어 보기를 연다', async () => {
    const events = userEvent.setup();
    await render(<SearchScreen />);
    await events.type(searchInput(), 'run', { submitEditing: true });

    await events.press(await screen.findByTestId('shok-tile-9'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/shok/[postId]',
      params: { postId: '9', keyword: 'run' },
    });
  });

  test('initialKeyword로 열면 쇽 결과를 보이고 파라미터를 비운다', async () => {
    await render(<SearchScreen initialKeyword="run" />);

    expect(await screen.findByTestId('shok-tile-9')).toBeOnTheScreen();
    expect(searchInput()).toHaveDisplayValue('run');
    expect(router.setParams).toHaveBeenCalledWith({ keyword: undefined });
    expect(mockApiGet).not.toHaveBeenCalledWith(EXPLORE_PATH, expect.anything());
  });

  test('열려 있는 동안 initialKeyword가 들어오면 그 검색어의 쇽 결과로 바꾼다', async () => {
    await render(<SearchScreen />);
    await screen.findByTestId('shok-tile-5');
    expect(router.setParams).not.toHaveBeenCalled();

    // 모두 보기에서 dismissTo로 돌아오면 라우트가 새 params를 넘긴다
    await screen.rerender(<SearchScreen initialKeyword="run" />);

    expect(await screen.findByTestId('shok-tile-9')).toBeOnTheScreen();
    expect(searchInput()).toHaveDisplayValue('run');
    expect(screen.getByRole('button', { name: '취소' })).toBeOnTheScreen();
    expect(router.setParams).toHaveBeenCalledWith({ keyword: undefined });

    // params를 비워 undefined가 들어와도 결과는 그대로다
    await screen.rerender(<SearchScreen initialKeyword={undefined} />);
    expect(screen.getByTestId('shok-tile-9')).toBeOnTheScreen();
  });

  test('화면이 다시 보이면 최근 검색을 다시 받는다', async () => {
    await render(<SearchScreen />);
    await fireEvent(searchInput(), 'focus');
    await screen.findByText('hiking');
    expect(mockGetRecent).toHaveBeenCalledTimes(1);

    await mockFocusAgain();

    await waitFor(() => expect(mockGetRecent).toHaveBeenCalledTimes(2));
  });

  test('북마크를 누르면 준비 중 토스트를 보인다', async () => {
    await render(<SearchScreen />);

    await userEvent.setup().press(screen.getByRole('button', { name: '저장됨' }));

    expect(await screen.findByText('준비 중이에요')).toBeOnTheScreen();
  });

  test('둘러보기를 받지 못하면 에러와 다시 시도를 보인다', async () => {
    mockApiGet.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'boom'));
    await render(<SearchScreen />);

    const retry = await screen.findByRole('button', { name: '다시 시도' });
    await userEvent.setup().press(retry);

    expect(await screen.findByTestId('shok-tile-5')).toBeOnTheScreen();
    expect(within(screen.getByTestId('explore-grid')).getByTestId('shok-tile-6')).toBeOnTheScreen();
  });
});
