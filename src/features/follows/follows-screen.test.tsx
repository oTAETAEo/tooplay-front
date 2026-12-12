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
import { Alert, type AlertButton, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, ApiError } from '@/shared/api/client';
import type { MyProfile } from '@/shared/api/me';
import type { UserProfile } from '@/shared/api/user';
import { setupI18n } from '@/shared/i18n';
import { openProfile } from '@/shared/lib/profile-routes';
import { ToastProvider } from '@/shared/ui';

import { getFollowList, removeFollower, unfollow } from './api';
import { FollowsScreen } from './follows-screen';
import type { FollowTab, FollowUser } from './types';

jest.mock('@/shared/lib/profile-routes', () => ({ openProfile: jest.fn() }));
jest.mock('./api', () => ({
  FOLLOW_PAGE_SIZE: 20,
  getFollowList: jest.fn(),
  removeFollower: jest.fn(),
  unfollow: jest.fn(),
}));
// 목록 주인의 머리(/users/me, /users/{id})는 shared/api가 클라이언트로 부른다.
// 목록은 ./api 목이라 클라이언트로 가는 요청은 머리뿐이다. 경로로 내 것과 남의 것을 나눠 준다.
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  api: { get: jest.fn() },
}));
const mockApiGet = jest.mocked(api.get);
const mockGetFollowList = jest.mocked(getFollowList);
const mockRemoveFollower = jest.mocked(removeFollower);
const mockUnfollow = jest.mocked(unfollow);

const profile: MyProfile = {
  nickName: 'TaeTae',
  statusMsg: null,
  profileImage: null,
  followerCount: 3,
  followingCount: 7,
  friendCount: 2,
  galleryCount: 0,
  activityCount: 0,
};

const songi: UserProfile = {
  ...profile,
  nickName: '송이송이',
  followerCount: 12,
  followingCount: 8,
  friendCount: 1,
  profileScope: 'PUBLIC',
  canViewProfileContents: true,
  relationshipStatus: 'NONE',
};

const minji: FollowUser = {
  userId: 7,
  nickName: '민지',
  profileImage: null,
  statusMsg: null,
  followStatus: 'NONE',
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

const render = (ui: ReactElement) => rntlRender(ui, { wrapper: Providers });

/** 탭마다 다른 목록을 준다 */
function listsBy(lists: Partial<Record<FollowTab, FollowUser[]>>) {
  mockGetFollowList.mockImplementation(async (_owner, tab) => ({
    items: lists[tab] ?? [],
    nextCursor: null,
    hasNext: false,
  }));
}

/** 마지막 확인 창의 제목과 버튼 */
function lastAlert() {
  const calls = jest.mocked(Alert.alert).mock.calls;
  const [title, , buttons] = calls[calls.length - 1];
  return { title, buttons: buttons as AlertButton[] };
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockApiGet.mockImplementation(async (path: string) => {
    if (path === '/api/v1/users/me') return profile;
    if (path === '/api/v1/users/42') return songi;
    throw new Error(`unexpected ${path}`);
  });
  listsBy({});
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('FollowsScreen', () => {
  test('머리에 내 닉네임, 탭에 숫자와 이름표', async () => {
    await render(<FollowsScreen initialTab="followers" onBack={jest.fn()} />);

    expect(await screen.findByText('TaeTae')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '3 팔로워' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '7 팔로잉' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '2 친구' })).toBeOnTheScreen();
  });

  test('팔로잉 탭으로 열면 팔로잉 탭이 골라져 있다', async () => {
    await render(<FollowsScreen initialTab="followings" onBack={jest.fn()} />);

    expect(await screen.findByRole('tab', { name: '7 팔로잉' })).toBeSelected();
    expect(screen.getByRole('tab', { name: '3 팔로워' })).not.toBeSelected();
  });

  test('탭을 누르면 그 탭이 골라진다', async () => {
    await render(<FollowsScreen initialTab="followers" onBack={jest.fn()} />);

    await userEvent.setup().press(await screen.findByRole('tab', { name: '2 친구' }));

    expect(screen.getByRole('tab', { name: '2 친구' })).toBeSelected();
    expect(screen.getByRole('tab', { name: '3 팔로워' })).not.toBeSelected();
  });

  test('팔로워 X를 누르고 확인하면 removeFollower를 부르고 줄이 사라진다', async () => {
    listsBy({ followers: [minji] });
    mockRemoveFollower.mockResolvedValue({});
    await render(<FollowsScreen initialTab="followers" onBack={jest.fn()} />);
    const followers = await screen.findByTestId('follow-list-followers');

    await userEvent
      .setup()
      .press(await within(followers).findByRole('button', { name: '팔로워 삭제' }));

    const { title, buttons } = lastAlert();
    expect(title).toBe('민지님을 팔로워에서 삭제할까요?');
    expect(buttons.map((button) => button.text)).toEqual(['취소', '팔로워 삭제']);
    // 지운 뒤 다시 받을 때 서버에서도 빠진 목록을 준다
    listsBy({});
    await act(async () => {
      buttons[1].onPress?.();
    });

    expect(mockRemoveFollower).toHaveBeenCalledWith(7);
    await waitFor(() => expect(within(followers).queryByText('민지')).toBeNull());
  });

  test('팔로잉 X를 누르고 확인하면 unfollow를 부른다', async () => {
    listsBy({ followings: [minji] });
    mockUnfollow.mockResolvedValue({ targetUserId: 0 });
    await render(<FollowsScreen initialTab="followings" onBack={jest.fn()} />);
    const followings = await screen.findByTestId('follow-list-followings');

    await userEvent
      .setup()
      .press(await within(followings).findByRole('button', { name: '팔로우 취소' }));

    const { title, buttons } = lastAlert();
    expect(title).toBe('민지님 팔로우를 취소할까요?');
    expect(buttons.map((button) => button.text)).toEqual(['취소', '팔로우 취소']);
    await act(async () => {
      buttons[1].onPress?.();
    });

    expect(mockUnfollow).toHaveBeenCalledWith(7);
  });

  test('친구 탭에는 X가 없다', async () => {
    listsBy({ friends: [{ ...minji, followStatus: 'FRIEND' }] });
    await render(<FollowsScreen initialTab="friends" onBack={jest.fn()} />);
    const friends = await screen.findByTestId('follow-list-friends');

    expect(await within(friends).findByText('민지')).toBeOnTheScreen();
    expect(within(friends).queryByLabelText('팔로워 삭제')).toBeNull();
    expect(within(friends).queryByLabelText('팔로우 취소')).toBeNull();
  });

  test('지우기에 실패하면 줄을 되돌리고 키보드를 내린 뒤 토스트로 알린다', async () => {
    jest.spyOn(Keyboard, 'dismiss');
    listsBy({ followers: [minji] });
    mockRemoveFollower.mockRejectedValue(new ApiError(500, 'G001', 'boom'));
    await render(<FollowsScreen initialTab="followers" onBack={jest.fn()} />);
    const followers = await screen.findByTestId('follow-list-followers');

    await userEvent
      .setup()
      .press(await within(followers).findByRole('button', { name: '팔로워 삭제' }));
    await act(async () => {
      lastAlert().buttons[1].onPress?.();
    });

    expect(
      await screen.findByText('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'),
    ).toBeOnTheScreen();
    expect(within(followers).getByText('민지')).toBeOnTheScreen();
    // 토스트가 키보드에 가리지 않게 내린다
    expect(Keyboard.dismiss).toHaveBeenCalled();
  });

  test('탭을 바꾸면 키보드를 내린다(숨은 탭 검색창에 글자가 들어가지 않게)', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await render(<FollowsScreen initialTab="followers" onBack={jest.fn()} />);

    await userEvent.setup().press(await screen.findByRole('tab', { name: '7 팔로잉' }));

    expect(dismiss).toHaveBeenCalled();
    // 옆으로 밀어 넘길 때도 키보드를 내린다
    expect(screen.getByTestId('follows-pager').props.keyboardDismissMode).toBe('on-drag');
  });

  test('목록 끝은 홈 인디케이터만큼 띄운다', async () => {
    jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 0, bottom: 34, left: 0, right: 0 });
    listsBy({ followers: [minji] });
    await render(<FollowsScreen initialTab="followers" onBack={jest.fn()} />);

    const list = await screen.findByTestId('follow-list-followers');

    expect(list.props.contentContainerStyle).toEqual(
      expect.objectContaining({ paddingBottom: 34 }),
    );
  });

  test('남의 목록은 그 회원의 닉네임과 숫자를 보이고, 그 회원 id로 부르고, X가 없다', async () => {
    listsBy({ followers: [minji], followings: [minji] });
    await render(<FollowsScreen owner={42} initialTab="followers" onBack={jest.fn()} />);

    expect(await screen.findByText('송이송이')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '12 팔로워' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '8 팔로잉' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '1 친구' })).toBeOnTheScreen();
    const followers = await screen.findByTestId('follow-list-followers');
    expect(await within(followers).findByText('민지')).toBeOnTheScreen();
    expect(mockGetFollowList).toHaveBeenCalledWith(42, 'followers', expect.anything());
    expect(screen.queryByLabelText('팔로워 삭제')).toBeNull();
    expect(screen.queryByLabelText('팔로우 취소')).toBeNull();
  });

  test('줄을 누르면 키보드를 내리고 그 사람의 프로필을 연다', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    listsBy({ followers: [minji] });
    await render(<FollowsScreen owner={42} initialTab="followers" onBack={jest.fn()} />);
    const followers = await screen.findByTestId('follow-list-followers');

    await userEvent.setup().press(await within(followers).findByRole('button', { name: '민지' }));

    expect(dismiss).toHaveBeenCalled();
    expect(openProfile).toHaveBeenCalledWith(7);
  });

  test('뒤로 가기를 누르면 onBack', async () => {
    const onBack = jest.fn();
    await render(<FollowsScreen initialTab="followers" onBack={onBack} />);

    await userEvent.setup().press(await screen.findByRole('button', { name: '뒤로 가기' }));

    expect(onBack).toHaveBeenCalled();
  });
});
