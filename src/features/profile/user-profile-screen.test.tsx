import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';

import { followUser, unfollowUser } from '@/shared/api/follow';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getUserProfile, getUserProfileGrid, getUserProfileShokGrid } from './api';
import type { ProfileGridItem, UserProfile } from './types';
import { UserProfileScreen } from './user-profile-screen';

jest.mock('./api', () => ({
  PROFILE_GRID_PAGE_SIZE: 30,
  getMyProfileGrid: jest.fn(),
  getUserProfile: jest.fn(),
  getUserProfileGrid: jest.fn(),
  getUserProfileShokGrid: jest.fn(),
}));
jest.mock('@/shared/api/follow', () => ({
  ...jest.requireActual('@/shared/api/follow'),
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
}));
const mockSetOptions = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useNavigation: () => ({ setOptions: mockSetOptions }),
}));
const mockGetUserProfile = jest.mocked(getUserProfile);
const mockGetUserProfileGrid = jest.mocked(getUserProfileGrid);
const mockGetUserProfileShokGrid = jest.mocked(getUserProfileShokGrid);
const mockFollowUser = jest.mocked(followUser);
const mockUnfollowUser = jest.mocked(unfollowUser);

const userProfile = (over: Partial<UserProfile> = {}): UserProfile => ({
  nickName: '최태현',
  statusMsg: '같이 달려요',
  profileImage: null,
  followerCount: 10,
  followingCount: 4,
  friendCount: 1,
  galleryCount: 2,
  activityCount: 12,
  profileScope: 'PUBLIC',
  canViewProfileContents: true,
  relationshipStatus: 'NONE',
  ...over,
});

const gridItem = (over: Partial<ProfileGridItem>): ProfileGridItem => ({
  postId: 1,
  title: '오늘의 라이딩',
  thumbnail: 'https://cdn.test/thumb.jpg',
  contentType: 'PHOTO',
  mediaCount: 1,
  isShok: false,
  ...over,
});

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
const renderScreen = (onBack = jest.fn()) =>
  render(<UserProfileScreen userId={7} onBack={onBack} />);

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  // jest.setup.ts의 safe area 목은 두고, 이 파일의 목만 구현까지 비운다
  jest.clearAllMocks();
  [
    mockGetUserProfile,
    mockGetUserProfileGrid,
    mockGetUserProfileShokGrid,
    mockFollowUser,
    mockUnfollowUser,
  ].forEach((mock) => mock.mockReset());
  mockGetUserProfile.mockResolvedValue(userProfile());
  mockGetUserProfileGrid.mockResolvedValue({ items: [], nextCursor: null, hasNext: false });
  mockGetUserProfileShokGrid.mockResolvedValue({ items: [], nextCursor: null, hasNext: false });
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('UserProfileScreen', () => {
  test('그 회원의 닉네임, 상태 메시지, 숫자 네 개를 보여 주고 편집 버튼은 없다', async () => {
    await renderScreen();

    expect(await screen.findByText('최태현')).toBeOnTheScreen();
    expect(mockGetUserProfile).toHaveBeenCalledWith(7);
    expect(screen.getByText('같이 달려요')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-stat-팔로워')).getByText('10')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '프로필 편집' })).toBeNull();
  });

  test('그 회원의 격자를 불러 칸을 그리고, 칸을 누르면 글 상세를 연다', async () => {
    const user = userEvent.setup();
    mockGetUserProfileGrid.mockResolvedValue({
      items: [gridItem({ postId: 21 })],
      nextCursor: null,
      hasNext: false,
    });
    await renderScreen();

    await user.press(await screen.findByTestId('profile-tile-21'));

    expect(mockGetUserProfileGrid).toHaveBeenCalledWith(7, undefined);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '21' },
    });
  });

  test('쇽에 올린 글이 있는 회원이면 탭이 보이고, 쇽 탭을 누르면 그 쇽 글을 보인다', async () => {
    const user = userEvent.setup();
    mockGetUserProfileShokGrid.mockResolvedValue({
      items: [gridItem({ postId: 31, isShok: true, contentType: 'VIDEO' })],
      nextCursor: null,
      hasNext: false,
    });
    await renderScreen();

    await user.press(await screen.findByRole('tab', { name: '쇽' }));

    expect(await screen.findByTestId('profile-tile-31')).toBeOnTheScreen();
    expect(mockGetUserProfileShokGrid).toHaveBeenCalledWith(7, undefined);
  });

  test('쇽 탭에서는 화면 아무 데서나 밀어 뒤로 가기를 끈다(오른쪽으로 밀면 전체 탭으로 간다)', async () => {
    const user = userEvent.setup();
    mockGetUserProfileShokGrid.mockResolvedValue({
      items: [gridItem({ postId: 31, isShok: true, contentType: 'VIDEO' })],
      nextCursor: null,
      hasNext: false,
    });
    await renderScreen();
    // 전체 탭에서는 오른쪽으로 밀면 뒤로 간다
    expect(mockSetOptions).toHaveBeenLastCalledWith({ fullScreenGestureEnabled: true });

    await user.press(await screen.findByRole('tab', { name: '쇽' }));
    expect(mockSetOptions).toHaveBeenLastCalledWith({ fullScreenGestureEnabled: false });

    await user.press(screen.getByRole('tab', { name: '전체' }));
    expect(mockSetOptions).toHaveBeenLastCalledWith({ fullScreenGestureEnabled: true });
  });

  test('쇽에 올린 글이 없는 회원이면 탭 없이 전체 격자만 보인다', async () => {
    mockGetUserProfileGrid.mockResolvedValue({
      items: [gridItem({ postId: 21 })],
      nextCursor: null,
      hasNext: false,
    });
    await renderScreen();

    expect(await screen.findByTestId('profile-tile-21')).toBeOnTheScreen();
    // 쇽이 있는지 알려고 첫 페이지를 미리 받는다
    expect(mockGetUserProfileShokGrid).toHaveBeenCalledWith(7, undefined);
    expect(screen.queryByRole('tab')).toBeNull();
  });

  test('쇽이 있는지 모르는 동안(받는 중, 실패)에는 탭을 그리지 않는다', async () => {
    mockGetUserProfileGrid.mockResolvedValue({
      items: [gridItem({ postId: 21 })],
      nextCursor: null,
      hasNext: false,
    });
    mockGetUserProfileShokGrid.mockRejectedValue(new Error('network'));
    await renderScreen();

    expect(await screen.findByTestId('profile-tile-21')).toBeOnTheScreen();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  test.each([
    ['NONE', '팔로우'],
    ['FOLLOWER', '맞팔로우'],
    ['FOLLOWING', '팔로잉'],
    ['FRIEND', '팔로잉'],
    ['PENDING', '팔로우'],
  ] as const)('관계가 %s이면 버튼은 "%s"', async (relationshipStatus, label) => {
    mockGetUserProfile.mockResolvedValue(userProfile({ relationshipStatus }));
    await renderScreen();

    expect(await screen.findByRole('button', { name: label })).toBeOnTheScreen();
  });

  test('팔로우를 누르면 팔로우하고 버튼과 팔로워 수가 바로 바뀐다', async () => {
    const user = userEvent.setup();
    mockFollowUser.mockReturnValue(new Promise(() => {}));
    await renderScreen();

    await user.press(await screen.findByRole('button', { name: '팔로우' }));

    expect(mockFollowUser).toHaveBeenCalledWith(7);
    expect(await screen.findByRole('button', { name: '팔로잉' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-stat-팔로워')).getByText('11')).toBeOnTheScreen();
  });

  test('팔로잉을 누르면 언팔로우한다', async () => {
    const user = userEvent.setup();
    mockGetUserProfile.mockResolvedValue(userProfile({ relationshipStatus: 'FOLLOWING' }));
    mockUnfollowUser.mockReturnValue(new Promise(() => {}));
    await renderScreen();

    await user.press(await screen.findByRole('button', { name: '팔로잉' }));

    expect(mockUnfollowUser).toHaveBeenCalledWith(7);
    expect(await screen.findByRole('button', { name: '팔로우' })).toBeOnTheScreen();
  });

  test('팔로우가 실패하면 버튼을 되돌리고 토스트로 알린다', async () => {
    const user = userEvent.setup();
    mockFollowUser.mockRejectedValue(new Error('boom'));
    await renderScreen();

    await user.press(await screen.findByRole('button', { name: '팔로우' }));

    expect(
      await screen.findByText('문제가 발생했어요. 잠시 후 다시 시도해 주세요.'),
    ).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByRole('button', { name: '팔로우' })).toBeOnTheScreen());
  });

  test('볼 수 없는 계정이면 격자를 부르지 않고 비공개라고 알린다', async () => {
    mockGetUserProfile.mockResolvedValue(
      userProfile({ profileScope: 'PRIVATE', canViewProfileContents: false }),
    );
    await renderScreen();

    expect(await screen.findByText('비공개 프로필입니다')).toBeOnTheScreen();
    expect(mockGetUserProfileGrid).not.toHaveBeenCalled();
    expect(mockGetUserProfileShokGrid).not.toHaveBeenCalled();
    // 볼 수 없으면 탭도 그리지 않는다(인스타그램 비공개 계정처럼)
    expect(screen.queryByRole('tab')).toBeNull();
  });

  test('머리를 못 불러오면 에러 화면을 보인다', async () => {
    mockGetUserProfile.mockRejectedValue(new Error('boom'));
    await renderScreen();

    expect(
      await screen.findByText('문제가 발생했어요. 잠시 후 다시 시도해 주세요.'),
    ).toBeOnTheScreen();
  });

  test('뒤로 가기 버튼을 누르면 onBack을 부른다', async () => {
    const user = userEvent.setup();
    const onBack = jest.fn();
    await renderScreen(onBack);

    await user.press(await screen.findByRole('button', { name: '뒤로 가기' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['팔로워', 'followers'],
    ['팔로잉', 'followings'],
    ['친구', 'friends'],
  ] as const)('%s 숫자를 누르면 그 회원의 %s 목록을 연다', async (label, tab) => {
    await renderScreen();

    await userEvent.setup().press(await screen.findByRole('button', { name: new RegExp(label) }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]/follows',
      params: { userId: '7', tab },
    });
  });

  test('볼 수 없는 계정이면 숫자를 누를 수 없다', async () => {
    mockGetUserProfile.mockResolvedValue(
      userProfile({ profileScope: 'PRIVATE', canViewProfileContents: false }),
    );
    await renderScreen();

    expect(await screen.findByText('비공개 프로필입니다')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /팔로워/ })).toBeNull();
  });

  test.each([
    ['FOLLOWER', '팔로워 전용 프로필입니다', '사진과 동영상을 보려면 이 프로필을 팔로우하세요.'],
    ['FRIEND', '친구 전용 프로필입니다', '서로 팔로우하는 친구만 볼 수 있어요.'],
    ['PRIVATE', '비공개 프로필입니다', '이 회원은 프로필을 공개하지 않아요.'],
  ] as const)(
    '잠긴 프로필(%s)은 자물쇠와 그 공개 범위의 제목, 안내를 보인다',
    async (profileScope, title, guide) => {
      mockGetUserProfile.mockResolvedValue(
        userProfile({ profileScope, canViewProfileContents: false }),
      );
      await renderScreen();

      expect(await screen.findByText(title)).toBeOnTheScreen();
      expect(screen.getByText(guide)).toBeOnTheScreen();
      expect(screen.getByTestId('private-profile-lock')).toBeOnTheScreen();
    },
  );

  test.each([['NONE'], ['FOLLOWER'], ['PENDING']] as const)(
    '프로필이 PRIVATE이고 팔로우하지 않았으면(%s) 팔로우 버튼이 없다(ADR-0012)',
    async (relationshipStatus) => {
      mockGetUserProfile.mockResolvedValue(
        userProfile({ profileScope: 'PRIVATE', canViewProfileContents: false, relationshipStatus }),
      );
      await renderScreen();

      expect(await screen.findByText('비공개 프로필입니다')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: '팔로우' })).toBeNull();
      expect(screen.queryByRole('button', { name: '맞팔로우' })).toBeNull();
    },
  );

  test.each([
    ['FOLLOWING', 'NONE'],
    ['FRIEND', 'FOLLOWER'],
  ] as const)(
    '프로필이 PRIVATE여도 이미 팔로우 중이면(%s) 팔로잉 버튼으로 언팔로우할 수 있고, 그 뒤 버튼이 사라진다',
    async (relationshipStatus, afterUnfollow) => {
      mockGetUserProfile.mockResolvedValue(
        userProfile({ profileScope: 'PRIVATE', canViewProfileContents: false, relationshipStatus }),
      );
      mockUnfollowUser.mockResolvedValue({ targetUserId: 7 });
      await renderScreen();
      const followingButton = await screen.findByRole('button', { name: '팔로잉' });

      // 끊은 뒤 다시 받는 프로필은 팔로우하지 않은 상태다
      mockGetUserProfile.mockResolvedValue(
        userProfile({
          profileScope: 'PRIVATE',
          canViewProfileContents: false,
          relationshipStatus: afterUnfollow,
        }),
      );
      await userEvent.setup().press(followingButton);

      expect(mockUnfollowUser).toHaveBeenCalledWith(7);
      // 팔로우하지 않은 비공개 계정이 되어 다시 팔로우할 버튼이 없다(ADR-0012 결과)
      await waitFor(() => expect(mockGetUserProfile).toHaveBeenCalledTimes(2));
      expect(screen.queryByRole('button', { name: '팔로잉' })).toBeNull();
      expect(screen.queryByRole('button', { name: '팔로우' })).toBeNull();
      expect(screen.queryByRole('button', { name: '맞팔로우' })).toBeNull();
    },
  );
});
