import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { Alert, type AlertButton } from 'react-native';

import { setupI18n } from '@/shared/i18n';
import { openProfile } from '@/shared/lib/profile-routes';
import { ToastProvider } from '@/shared/ui';

import { addRecentSearch, clearRecentSearches, deleteRecentSearch, getRecentSearches } from './api';
import { RecentSearchesScreen } from './recent-searches-screen';
import type { RecentSearchPage, SearchUser } from './types';

// 화면이 다시 보이는 것을 흉내 낸다. 처음 그릴 때 한 번 부르고(첫 포커스), 테스트가 mockFocusAgain()으로 또 부른다.
let mockFocusEffect: (() => void) | undefined;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { push: jest.fn(), dismissTo: jest.fn() },
    useFocusEffect: (effect: () => void) => {
      mockFocusEffect = effect;
      useEffect(() => effect(), [effect]);
    },
  };
});
jest.mock('@/shared/lib/profile-routes', () => ({ openProfile: jest.fn() }));
jest.mock('./api', () => ({
  getRecentSearches: jest.fn(),
  addRecentSearch: jest.fn(),
  deleteRecentSearch: jest.fn(),
  clearRecentSearches: jest.fn(),
}));
const mockGetRecent = jest.mocked(getRecentSearches);
const mockAddRecent = jest.mocked(addRecentSearch);
const mockDeleteRecent = jest.mocked(deleteRecentSearch);
const mockClearRecent = jest.mocked(clearRecentSearches);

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
    { recentId: 12, searchedAt: '2026-12-11T00:00:00Z', type: 'KEYWORD', keyword: 'run' },
  ],
  nextCursor: null,
  hasNext: false,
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

const mockFocusAgain = () => act(() => mockFocusEffect?.());
const render = (ui: ReactElement) => rntlRender(ui, { wrapper: Providers });

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockGetRecent.mockResolvedValue(recentPage);
  mockAddRecent.mockResolvedValue(undefined);
  mockDeleteRecent.mockResolvedValue(undefined);
  mockClearRecent.mockResolvedValue(undefined);
});
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});

describe('RecentSearchesScreen', () => {
  test('모두 지우기 확인을 누르면 모두 지우고 빈 화면 문구를 보인다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await render(<RecentSearchesScreen onBack={jest.fn()} />);
    await screen.findByText('민지');

    await user.press(screen.getByRole('button', { name: '모두 지우기' }));

    expect(alert).toHaveBeenCalledWith('최근 검색을 모두 지울까요?', undefined, expect.any(Array));
    const buttons = alert.mock.calls[0][2] as AlertButton[];
    buttons.find((button) => button.text === '확인')?.onPress?.();

    expect(await screen.findByText('최근 검색 내역이 없어요')).toBeOnTheScreen();
    expect(mockClearRecent).toHaveBeenCalledTimes(1);
    // 목록이 비면 모두 지우기는 숨긴다
    expect(screen.queryByRole('button', { name: '모두 지우기' })).toBeNull();
    alert.mockRestore();
  });

  test('검색어 줄을 누르면 검색 탭으로 돌아가며 그 검색어를 넘긴다', async () => {
    const user = userEvent.setup();
    await render(<RecentSearchesScreen onBack={jest.fn()} />);

    await user.press(await screen.findByText('run'));

    expect(router.dismissTo).toHaveBeenCalledWith({
      pathname: '/search',
      params: { keyword: 'run' },
    });
    await waitFor(() =>
      expect(mockAddRecent).toHaveBeenCalledWith(
        { type: 'KEYWORD', keyword: 'run' },
        expect.anything(),
      ),
    );
  });

  test('사람 줄을 누르면 프로필을 열고 기록한다', async () => {
    const user = userEvent.setup();
    await render(<RecentSearchesScreen onBack={jest.fn()} />);

    await user.press(await screen.findByText('민지'));

    expect(openProfile).toHaveBeenCalledWith(7);
    await waitFor(() =>
      expect(mockAddRecent).toHaveBeenCalledWith({ type: 'USER', userId: 7 }, expect.anything()),
    );
  });

  test('프로필에서 돌아와 다시 보이면 최근 검색을 다시 받는다(처음 보일 때는 건너뛴다)', async () => {
    await render(<RecentSearchesScreen onBack={jest.fn()} />);
    await screen.findByText('민지');
    expect(mockGetRecent).toHaveBeenCalledTimes(1);

    await mockFocusAgain();

    await waitFor(() => expect(mockGetRecent).toHaveBeenCalledTimes(2));
  });

  test('뒤로 버튼은 onBack을 부른다', async () => {
    const onBack = jest.fn();
    const user = userEvent.setup();
    await render(<RecentSearchesScreen onBack={onBack} />);
    await screen.findByText('민지');

    await user.press(screen.getByRole('button', { name: '뒤로 가기' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
