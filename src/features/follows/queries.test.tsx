import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { getMyProfile } from '@/shared/api/me';
import { getUserProfile } from '@/shared/api/user';

import { getFollowList, removeFollower, unfollow } from './api';
import { followKeys, useFollowList, useFollowOwner, useRemoveFollow } from './queries';
import type { FollowPage, FollowUser } from './types';

jest.mock('./api', () => ({
  getFollowList: jest.fn(),
  removeFollower: jest.fn(),
  unfollow: jest.fn(),
}));
jest.mock('@/shared/api/me', () => ({
  ...jest.requireActual('@/shared/api/me'),
  getMyProfile: jest.fn(),
}));
jest.mock('@/shared/api/user', () => ({
  ...jest.requireActual('@/shared/api/user'),
  getUserProfile: jest.fn(),
}));
const mockGetMyProfile = jest.mocked(getMyProfile);
const mockGetUserProfile = jest.mocked(getUserProfile);
const mockGetFollowList = jest.mocked(getFollowList);
const mockRemoveFollower = jest.mocked(removeFollower);
const mockUnfollow = jest.mocked(unfollow);

const clients: QueryClient[] = [];

// 캐시 정리 타이머(gcTime)가 남으면 jest가 끝나지 않는다. 테스트마다 비운다.
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, wrapper: Wrapper };
}

const user = (userId: number): FollowUser => ({
  userId,
  nickName: `user${userId}`,
  profileImage: null,
  statusMsg: null,
  followStatus: 'NONE',
});

const listData = (ids: number[]): InfiniteData<FollowPage, number | undefined> => ({
  pages: [{ items: ids.map(user), nextCursor: null, hasNext: false }],
  pageParams: [undefined],
});

const idsIn = (client: QueryClient, key: readonly unknown[]) =>
  client
    .getQueryData<InfiniteData<FollowPage>>(key)
    ?.pages.flatMap((page) => page.items.map((item) => item.userId));

beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

test('useFollowList는 첫 페이지를 커서 없이, 다음은 받은 nextCursor로 부르고 hasNext false면 멈춘다', async () => {
  mockGetFollowList
    .mockResolvedValueOnce({ items: [], nextCursor: 9, hasNext: true })
    .mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });
  const { wrapper } = setup();
  const { result } = await renderHook(() => useFollowList('me', 'friends', 'ab'), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetFollowList).toHaveBeenLastCalledWith('me', 'friends', {
    keyword: 'ab',
    cursor: undefined,
  });
  // TanStack Query는 읽은 값이 바뀔 때만 다시 그린다. 끝났는지 보려면 먼저 읽어 둔다.
  expect(result.current.hasNextPage).toBe(true);

  await act(async () => {
    await result.current.fetchNextPage();
  });

  expect(mockGetFollowList).toHaveBeenLastCalledWith('me', 'friends', { keyword: 'ab', cursor: 9 });
  await waitFor(() => expect(result.current.hasNextPage).toBe(false));
});

test('남의 목록은 그 회원 id로 부르고, 문자열 커서를 다음 페이지에 그대로 넘긴다', async () => {
  mockGetFollowList
    .mockResolvedValueOnce({ items: [], nextCursor: 'YWJj', hasNext: true })
    .mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });
  const { wrapper } = setup();
  const { result } = await renderHook(() => useFollowList(42, 'followers', ''), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetFollowList).toHaveBeenLastCalledWith(42, 'followers', {
    keyword: '',
    cursor: undefined,
  });
  expect(result.current.hasNextPage).toBe(true);

  await act(async () => {
    await result.current.fetchNextPage();
  });

  expect(mockGetFollowList).toHaveBeenLastCalledWith(42, 'followers', {
    keyword: '',
    cursor: 'YWJj',
  });
});

test('내 목록과 남의 목록은 같은 탭, 같은 검색어여도 캐시가 따로다', () => {
  expect(followKeys.list('me', 'followers', '')).not.toEqual(followKeys.list(42, 'followers', ''));
  expect(followKeys.list(42, 'followers', '')).not.toEqual(followKeys.list(43, 'followers', ''));
});

test('remove는 그 탭의 모든 검색어 목록에서 줄을 뺀다', async () => {
  // 응답을 붙잡아 두고, 응답 전에 캐시를 본다
  mockRemoveFollower.mockReturnValue(new Promise(() => {}));
  const { client, wrapper } = setup();
  client.setQueryData(followKeys.list('me', 'followers', ''), listData([7, 8]));
  client.setQueryData(followKeys.list('me', 'followers', 'a'), listData([7]));
  client.setQueryData(followKeys.list('me', 'followings', ''), listData([7]));
  // 남의 팔로워 목록에 같은 사람이 있어도 내 팔로워에서 지운 것과 상관없다
  client.setQueryData(followKeys.list(42, 'followers', ''), listData([7]));
  const { result } = await renderHook(() => useRemoveFollow('followers'), { wrapper });

  await act(async () => {
    result.current.mutate(7);
  });

  await waitFor(() => expect(idsIn(client, followKeys.list('me', 'followers', ''))).toEqual([8]));
  expect(idsIn(client, followKeys.list('me', 'followers', 'a'))).toEqual([]);
  expect(idsIn(client, followKeys.list('me', 'followings', ''))).toEqual([7]);
  expect(idsIn(client, followKeys.list(42, 'followers', ''))).toEqual([7]);
  expect(mockRemoveFollower).toHaveBeenCalledWith(7);
});

test('실패하면 목록을 되돌리고 onError를 부른다', async () => {
  const error = new Error('boom');
  mockRemoveFollower.mockRejectedValue(error);
  const onError = jest.fn();
  const { client, wrapper } = setup();
  client.setQueryData(followKeys.list('me', 'followers', ''), listData([7, 8]));
  client.setQueryData(followKeys.list('me', 'followers', 'a'), listData([7]));
  const { result } = await renderHook(() => useRemoveFollow('followers', { onError }), {
    wrapper,
  });

  await act(async () => {
    result.current.mutate(7);
  });

  await waitFor(() => expect(onError).toHaveBeenCalledWith(error));
  expect(idsIn(client, followKeys.list('me', 'followers', ''))).toEqual([7, 8]);
  expect(idsIn(client, followKeys.list('me', 'followers', 'a'))).toEqual([7]);
});

test.each([
  ['성공', () => mockUnfollow.mockResolvedValue({ targetUserId: 0 })],
  ['실패', () => mockUnfollow.mockRejectedValue(new Error('boom'))],
])('끝나면(%s) follows 전체와 me를 무효화한다', async (_label, arrange) => {
  arrange();
  const { client, wrapper } = setup();
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const { result } = await renderHook(() => useRemoveFollow('followings'), { wrapper });

  await act(async () => {
    result.current.mutate(7);
  });

  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me'] }));
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['follows'] });
  // 아래에 쌓인 그 사람의 프로필(팔로우 버튼, 팔로워 수)도 돌아갔을 때 맞게
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['user', 7] });
});

test('followings 탭은 unfollow를 부른다', async () => {
  mockUnfollow.mockResolvedValue({ targetUserId: 0 });
  const { wrapper } = setup();
  const { result } = await renderHook(() => useRemoveFollow('followings'), { wrapper });

  await act(async () => {
    result.current.mutate(7);
  });

  await waitFor(() => expect(mockUnfollow).toHaveBeenCalledWith(7));
  expect(mockRemoveFollower).not.toHaveBeenCalled();
});

test('useFollowOwner는 내 목록이면 내 정보를, 남의 목록이면 그 회원의 머리를 같은 키로 받는다', async () => {
  const head = (nickName: string) => ({
    nickName,
    statusMsg: null,
    profileImage: null,
    followerCount: 1,
    followingCount: 2,
    friendCount: 3,
    galleryCount: 0,
    activityCount: 0,
  });
  mockGetMyProfile.mockResolvedValue(head('나'));
  mockGetUserProfile.mockResolvedValue({
    ...head('남'),
    profileScope: 'PUBLIC',
    canViewProfileContents: true,
    relationshipStatus: 'NONE',
  });
  const { client, wrapper } = setup();

  const mine = await renderHook(() => useFollowOwner('me'), { wrapper });
  await waitFor(() => expect(mine.result.current.data?.nickName).toBe('나'));
  const theirs = await renderHook(() => useFollowOwner(42), { wrapper });
  await waitFor(() => expect(theirs.result.current.data?.nickName).toBe('남'));

  expect(mockGetUserProfile).toHaveBeenCalledWith(42);
  expect(client.getQueryData(['me'])).toMatchObject({ nickName: '나' });
  expect(client.getQueryData(['user', 42])).toMatchObject({ nickName: '남' });
});
