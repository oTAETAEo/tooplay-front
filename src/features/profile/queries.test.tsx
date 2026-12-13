import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { notifyPostEdited } from '@/shared/api/post-edit-events';
import type { ReactNode } from 'react';

import { followUser, unfollowUser } from '@/shared/api/follow';
import { meKeys } from '@/shared/api/me';
import { notifyPostRemoved } from '@/shared/api/post-removal';

import {
  getMyProfileGrid,
  getMyProfileShokGrid,
  getUserProfile,
  getUserProfileGrid,
  getUserProfileShokGrid,
} from './api';
import {
  connectProfileToPostRemovals,
  profileKeys,
  useMyProfileGrid,
  useMyProfileShokGrid,
  useToggleUserFollow,
  useUserProfile,
  useUserProfileGrid,
  useUserProfileShokGrid,
  connectProfileToPostEdits,
} from './queries';
import type { ProfileGridItem, UserProfile } from './types';

jest.mock('./api', () => ({
  getMyProfileGrid: jest.fn(),
  getMyProfileShokGrid: jest.fn(),
  getUserProfile: jest.fn(),
  getUserProfileGrid: jest.fn(),
  getUserProfileShokGrid: jest.fn(),
}));
jest.mock('@/shared/api/follow', () => ({
  ...jest.requireActual('@/shared/api/follow'),
  followUser: jest.fn(),
  unfollowUser: jest.fn(),
}));
const mockGetMyProfileGrid = jest.mocked(getMyProfileGrid);
const mockGetUserProfile = jest.mocked(getUserProfile);
const mockGetUserProfileGrid = jest.mocked(getUserProfileGrid);
const mockGetMyProfileShokGrid = jest.mocked(getMyProfileShokGrid);
const mockGetUserProfileShokGrid = jest.mocked(getUserProfileShokGrid);
const mockFollowUser = jest.mocked(followUser);
const mockUnfollowUser = jest.mocked(unfollowUser);

const clients: QueryClient[] = [];

// 캐시 정리 타이머(gcTime)가 남으면 jest가 끝나지 않는다. 테스트마다 비운다.
function createClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return client;
}

function wrapper(client = createClient()) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

// 앞 테스트에서 쓰지 않고 남은 mockResolvedValueOnce가 다음 테스트로 넘어가지 않게 구현까지 비운다
beforeEach(() => {
  jest.clearAllMocks();
  [
    mockGetMyProfileGrid,
    mockGetUserProfile,
    mockGetUserProfileGrid,
    mockGetMyProfileShokGrid,
    mockGetUserProfileShokGrid,
    mockFollowUser,
    mockUnfollowUser,
  ].forEach((mock) => mock.mockReset());
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

test('useMyProfileGrid는 첫 페이지를 커서 없이, 다음 페이지를 받은 커서로 부르고 hasNext가 false면 멈춘다', async () => {
  mockGetMyProfileGrid
    .mockResolvedValueOnce({ items: [], nextCursor: 'abc', hasNext: true })
    .mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });
  const { result } = await renderHook(() => useMyProfileGrid(), { wrapper: wrapper() });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetMyProfileGrid).toHaveBeenLastCalledWith(undefined);
  // TanStack Query는 읽은 값이 바뀔 때만 다시 그린다. 끝났는지 보려면 먼저 읽어 둔다.
  expect(result.current.hasNextPage).toBe(true);

  await act(async () => {
    await result.current.fetchNextPage();
  });

  expect(mockGetMyProfileGrid).toHaveBeenLastCalledWith('abc');
  await waitFor(() => expect(result.current.hasNextPage).toBe(false));
});

test('쇽 탭 격자는 탭을 처음 열 때(enabled)부터 받고, 받은 커서를 그대로 넘긴다', async () => {
  mockGetMyProfileShokGrid
    .mockResolvedValueOnce({ items: [], nextCursor: 'abc', hasNext: true })
    .mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });
  const { result, rerender } = await renderHook(
    ({ enabled }: { enabled: boolean }) => useMyProfileShokGrid(enabled),
    { wrapper: wrapper(), initialProps: { enabled: false } },
  );
  expect(mockGetMyProfileShokGrid).not.toHaveBeenCalled();

  await rerender({ enabled: true });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetMyProfileShokGrid).toHaveBeenLastCalledWith(undefined);
  expect(result.current.hasNextPage).toBe(true);

  await act(async () => {
    await result.current.fetchNextPage();
  });
  expect(mockGetMyProfileShokGrid).toHaveBeenLastCalledWith('abc');
});

test('남의 쇽 탭 격자는 그 회원의 쇽만 받고, 열지 않았으면 부르지 않는다', async () => {
  mockGetUserProfileShokGrid.mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });
  const { result } = await renderHook(() => useUserProfileShokGrid(7, true), {
    wrapper: wrapper(),
  });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetUserProfileShokGrid).toHaveBeenCalledWith(7, undefined);

  mockGetUserProfileShokGrid.mockClear();
  await renderHook(() => useUserProfileShokGrid(8, false), { wrapper: wrapper() });
  expect(mockGetUserProfileShokGrid).not.toHaveBeenCalled();
});

test('전체와 쇽 격자 키는 한 묶음(grids) 아래에 있어 한 번에 다시 받거나 고칠 수 있다', () => {
  expect(profileKeys.grid('all').slice(0, 2)).toEqual(profileKeys.grids());
  expect(profileKeys.grid('shok').slice(0, 2)).toEqual(profileKeys.grids());
  expect(profileKeys.grid('all')).not.toEqual(profileKeys.grid('shok'));
  expect(profileKeys.userGrid(7, 'shok').slice(0, -1)).toEqual(profileKeys.userGrids(7));
});

function makeUserProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    nickName: '최태현',
    statusMsg: null,
    profileImage: null,
    followerCount: 10,
    followingCount: 3,
    friendCount: 1,
    galleryCount: 4,
    activityCount: 5,
    profileScope: 'PUBLIC',
    canViewProfileContents: true,
    relationshipStatus: 'NONE',
    ...overrides,
  };
}

test('useUserProfile은 그 회원의 머리를 부른다', async () => {
  mockGetUserProfile.mockResolvedValueOnce(makeUserProfile());
  const { result } = await renderHook(() => useUserProfile(7), { wrapper: wrapper() });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetUserProfile).toHaveBeenCalledWith(7);
  expect(result.current.data?.nickName).toBe('최태현');
});

test('useUserProfileGrid는 받은 커서를 그대로 넘기고, 볼 수 없으면 부르지 않는다', async () => {
  mockGetUserProfileGrid
    .mockResolvedValueOnce({ items: [], nextCursor: 'abc', hasNext: true })
    .mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });
  const { result } = await renderHook(() => useUserProfileGrid(7, true), { wrapper: wrapper() });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetUserProfileGrid).toHaveBeenLastCalledWith(7, undefined);
  expect(result.current.hasNextPage).toBe(true);

  await act(async () => {
    await result.current.fetchNextPage();
  });
  expect(mockGetUserProfileGrid).toHaveBeenLastCalledWith(7, 'abc');

  mockGetUserProfileGrid.mockClear();
  await renderHook(() => useUserProfileGrid(8, false), { wrapper: wrapper() });
  expect(mockGetUserProfileGrid).not.toHaveBeenCalled();
});

describe('useToggleUserFollow', () => {
  // 화면처럼 머리를 보는 쿼리와 함께 그려야 끝난 뒤 다시 받기가 일어난다
  const renderToggle = (client: QueryClient, onError?: (error: unknown) => void) =>
    renderHook(
      () => ({ profile: useUserProfile(7), toggle: useToggleUserFollow(7, { onError }) }),
      { wrapper: wrapper(client) },
    );

  test('팔로우하면 응답 전에 팔로잉으로 바꾸고 팔로워 수를 하나 늘린 뒤, 끝나면 서버 값을 다시 받는다', async () => {
    const client = createClient();
    mockGetUserProfile.mockResolvedValueOnce(makeUserProfile());
    let resolveFollow: (value: { targetUserId: number }) => void = () => {};
    mockFollowUser.mockReturnValueOnce(new Promise((resolve) => (resolveFollow = resolve)));
    const { result } = await renderToggle(client);
    await waitFor(() => expect(result.current.profile.isSuccess).toBe(true));

    mockGetUserProfile.mockResolvedValueOnce(
      makeUserProfile({ relationshipStatus: 'FOLLOWING', followerCount: 11 }),
    );
    await act(async () => result.current.toggle.mutate(true));

    await waitFor(() =>
      expect(result.current.profile.data).toMatchObject({
        relationshipStatus: 'FOLLOWING',
        followerCount: 11,
      }),
    );
    expect(mockFollowUser).toHaveBeenCalledWith(7);
    expect(mockGetUserProfile).toHaveBeenCalledTimes(1);

    await act(async () => resolveFollow({ targetUserId: 7 }));

    await waitFor(() => expect(mockGetUserProfile).toHaveBeenCalledTimes(2));
  });

  test('나를 팔로우하는 회원을 맞팔로우하면 바로 친구로 보인다', async () => {
    const client = createClient();
    mockGetUserProfile.mockResolvedValue(makeUserProfile({ relationshipStatus: 'FOLLOWER' }));
    mockFollowUser.mockReturnValueOnce(new Promise(() => {}));
    const { result } = await renderToggle(client);
    await waitFor(() => expect(result.current.profile.isSuccess).toBe(true));

    await act(async () => result.current.toggle.mutate(true));
    await waitFor(() => expect(result.current.profile.data?.relationshipStatus).toBe('FRIEND'));
  });

  test('언팔로우가 실패하면 원래대로 되돌리고 onError를 부른다', async () => {
    const client = createClient();
    mockGetUserProfile.mockResolvedValue(
      makeUserProfile({ relationshipStatus: 'FRIEND', followerCount: 10 }),
    );
    mockUnfollowUser.mockRejectedValueOnce(new Error('boom'));
    const onError = jest.fn();
    const { result } = await renderToggle(client, onError);
    await waitFor(() => expect(result.current.profile.isSuccess).toBe(true));

    await act(async () => result.current.toggle.mutate(false));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(mockUnfollowUser).toHaveBeenCalledWith(7);
    expect(result.current.profile.data).toMatchObject({
      relationshipStatus: 'FRIEND',
      followerCount: 10,
    });
  });

  test.each([
    ['팔로우', true],
    ['언팔로우', false],
  ])(
    '%s가 끝나면 내 숫자와 팔로우 목록도 다시 받게 한다(목록에서 연 프로필이면 돌아갔을 때 맞는다)',
    async (_label, follow) => {
      const client = createClient();
      const invalidate = jest.spyOn(client, 'invalidateQueries');
      mockGetUserProfile.mockResolvedValue(makeUserProfile());
      mockFollowUser.mockResolvedValue({ targetUserId: 7 });
      mockUnfollowUser.mockResolvedValue({ targetUserId: 7 });
      const { result } = await renderToggle(client);
      await waitFor(() => expect(result.current.profile.isSuccess).toBe(true));

      await act(async () => result.current.toggle.mutate(follow));

      await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] }));
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['follows'] });
    },
  );
});

describe('connectProfileToPostRemovals', () => {
  const item = (postId: number): ProfileGridItem => ({
    postId,
    title: null,
    thumbnail: null,
    contentType: null,
    mediaCount: 0,
    isShok: false,
  });

  test('아카이브하거나 지운 글을 내 전체·쇽 격자에서 빼고 내 머리(글 수)를 다시 받게 한다', () => {
    const client = createClient();
    client.setQueryData(profileKeys.grid('all'), {
      pages: [{ items: [item(1), item(2)], nextCursor: null, hasNext: false }],
      pageParams: [undefined],
    });
    client.setQueryData(profileKeys.grid('shok'), {
      pages: [{ items: [item(1), item(3)], nextCursor: null, hasNext: false }],
      pageParams: [undefined],
    });
    client.setQueryData(meKeys.me(), { userId: 1 });
    const disconnect = connectProfileToPostRemovals(client);

    notifyPostRemoved(1);
    disconnect();

    const ids = (tab: 'all' | 'shok') =>
      client
        .getQueryData<{ pages: { items: ProfileGridItem[] }[] }>(profileKeys.grid(tab))
        ?.pages[0]?.items.map((i) => i.postId);
    expect(ids('all')).toEqual([2]);
    expect(ids('shok')).toEqual([3]);
    expect(client.getQueryState(meKeys.me())?.isInvalidated).toBe(true);
  });
});

describe('connectProfileToPostEdits', () => {
  test('글을 고쳤다는 알림을 받으면 내 전체·쇽 격자를 다시 받는다(쇽에 넣거나 뺐을 수 있다)', () => {
    const client = new QueryClient();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const disconnect = connectProfileToPostEdits(client);

    notifyPostEdited(1);
    disconnect();
    notifyPostEdited(2);

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: profileKeys.grids() });
    client.clear();
  });
});
