import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getFollowList } from '../api';
import type { FollowUser } from '../types';
import { FollowListPage } from './follow-list-page';

jest.mock('../api', () => ({
  FOLLOW_PAGE_SIZE: 20,
  getFollowList: jest.fn(),
  removeFollower: jest.fn(),
  unfollow: jest.fn(),
}));
const mockGetFollowList = jest.mocked(getFollowList);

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

const user = (over: Partial<FollowUser>): FollowUser => ({
  userId: 7,
  nickName: '민지',
  profileImage: null,
  statusMsg: '오늘도 라이딩',
  followStatus: 'NONE',
  ...over,
});

const page = (items: FollowUser[]) => ({ items, nextCursor: null, hasNext: false });

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockGetFollowList.mockResolvedValue(page([]));
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('FollowListPage', () => {
  test('검색창에 입력하면 잠시 뒤 그 검색어로 다시 부른다', async () => {
    await render(<FollowListPage owner="me" onUserPress={jest.fn()} tab="followers" width={360} />);
    await waitFor(() =>
      expect(mockGetFollowList).toHaveBeenCalledWith('me', 'followers', {
        keyword: '',
        cursor: undefined,
      }),
    );

    await userEvent.setup().type(screen.getByPlaceholderText('닉네임 검색'), 'ab');

    await waitFor(() =>
      expect(mockGetFollowList).toHaveBeenLastCalledWith('me', 'followers', {
        keyword: 'ab',
        cursor: undefined,
      }),
    );
    // 글자마다 부르지 않는다
    expect(mockGetFollowList).not.toHaveBeenCalledWith('me', 'followers', {
      keyword: 'a',
      cursor: undefined,
    });
  });

  test('줄에는 닉네임과 상태 메시지, 상태 메시지가 없으면 닉네임만', async () => {
    mockGetFollowList.mockResolvedValue(
      page([user({}), user({ userId: 8, nickName: '준호', statusMsg: null })]),
    );
    await render(<FollowListPage owner="me" onUserPress={jest.fn()} tab="followers" width={360} />);

    expect(await screen.findByText('민지')).toBeOnTheScreen();
    expect(screen.getByText('오늘도 라이딩')).toBeOnTheScreen();
    expect(screen.getByText('준호')).toBeOnTheScreen();
    expect(within(screen.getByTestId('follow-row-8')).getAllByText(/.+/)).toHaveLength(1);
  });

  test('onRemovePress가 있으면 X를 누를 때 그 사람을 넘긴다', async () => {
    const minji = user({});
    mockGetFollowList.mockResolvedValue(page([minji]));
    const onRemovePress = jest.fn();
    await render(
      <FollowListPage
        owner="me"
        onUserPress={jest.fn()}
        tab="followers"
        width={360}
        onRemovePress={onRemovePress}
      />,
    );

    await userEvent.setup().press(await screen.findByRole('button', { name: '팔로워 삭제' }));

    expect(onRemovePress).toHaveBeenCalledWith(minji);
  });

  test('팔로잉 탭의 X 이름은 팔로우 취소', async () => {
    mockGetFollowList.mockResolvedValue(page([user({})]));
    await render(
      <FollowListPage
        owner="me"
        onUserPress={jest.fn()}
        tab="followings"
        width={360}
        onRemovePress={jest.fn()}
      />,
    );

    expect(await screen.findByRole('button', { name: '팔로우 취소' })).toBeOnTheScreen();
  });

  test('onRemovePress가 없으면(친구 탭) X가 없다', async () => {
    mockGetFollowList.mockResolvedValue(page([user({ followStatus: 'FRIEND' })]));
    await render(<FollowListPage owner="me" onUserPress={jest.fn()} tab="friends" width={360} />);

    expect(await screen.findByText('민지')).toBeOnTheScreen();
    expect(screen.queryByLabelText('팔로워 삭제')).toBeNull();
    expect(screen.queryByLabelText('팔로우 취소')).toBeNull();
  });

  test('빈 목록은 탭 문구, 검색 중 빈 목록은 검색 결과 없음', async () => {
    await render(
      <FollowListPage owner="me" onUserPress={jest.fn()} tab="followings" width={360} />,
    );
    expect(await screen.findByText('아직 팔로우하는 사람이 없어요')).toBeOnTheScreen();

    await userEvent.setup().type(screen.getByPlaceholderText('닉네임 검색'), 'zz');

    expect(await screen.findByText('검색 결과가 없어요')).toBeOnTheScreen();
  });

  test('X로 지운 뒤 목록을 다시 받아도 당겨서 새로고침 표시는 켜지지 않는다', async () => {
    mockGetFollowList.mockResolvedValue(page([user({})]));
    await render(<FollowListPage owner="me" onUserPress={jest.fn()} tab="followers" width={360} />);
    await screen.findByText('민지');
    mockGetFollowList.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      clients[0].invalidateQueries({ queryKey: ['follows'] });
      // TanStack Query는 상태 변화를 모아서 다음 틱에 알린다
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(screen.getByTestId('follow-list-followers').props.refreshControl.props.refreshing).toBe(
      false,
    );
  });

  test('줄(사진, 닉네임)을 누르면 그 사람을 넘긴다', async () => {
    const minji = user({});
    mockGetFollowList.mockResolvedValue(page([minji]));
    const onUserPress = jest.fn();
    await render(
      <FollowListPage owner="me" tab="followers" width={360} onUserPress={onUserPress} />,
    );

    await userEvent.setup().press(await screen.findByRole('button', { name: '민지' }));

    expect(onUserPress).toHaveBeenCalledWith(minji);
  });

  test('남의 목록은 그 회원 id로 부른다', async () => {
    await render(<FollowListPage owner={42} onUserPress={jest.fn()} tab="friends" width={360} />);

    await waitFor(() =>
      expect(mockGetFollowList).toHaveBeenCalledWith(42, 'friends', {
        keyword: '',
        cursor: undefined,
      }),
    );
  });

  test('볼 수 없는 계정(403 MEMBER_005)이면 그렇다고 알린다', async () => {
    mockGetFollowList.mockRejectedValue(new ApiError(403, 'MEMBER_005', 'denied'));
    await render(<FollowListPage owner={42} onUserPress={jest.fn()} tab="followers" width={360} />);

    expect(await screen.findByText('볼 수 없는 계정이에요.')).toBeOnTheScreen();
  });

  test('불러오기 실패는 에러 화면, 다시 시도를 누르면 다시 부른다', async () => {
    mockGetFollowList.mockRejectedValueOnce(new Error('boom'));
    await render(<FollowListPage owner="me" onUserPress={jest.fn()} tab="friends" width={360} />);

    await userEvent.setup().press(await screen.findByRole('button', { name: '다시 시도' }));

    await waitFor(() => expect(mockGetFollowList).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('아직 친구가 없어요')).toBeOnTheScreen();
  });
});
