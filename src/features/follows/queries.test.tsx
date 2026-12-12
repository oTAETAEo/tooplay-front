import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { getFollowList, removeFollower, unfollow } from './api';
import { followKeys, useFollowList, useRemoveFollow } from './queries';
import type { FollowPage, FollowUser } from './types';

jest.mock('./api', () => ({
  getFollowList: jest.fn(),
  removeFollower: jest.fn(),
  unfollow: jest.fn(),
}));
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
  const { result } = await renderHook(() => useFollowList('friends', 'ab'), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockGetFollowList).toHaveBeenLastCalledWith('friends', {
    keyword: 'ab',
    cursor: undefined,
  });
  // TanStack Query는 읽은 값이 바뀔 때만 다시 그린다. 끝났는지 보려면 먼저 읽어 둔다.
  expect(result.current.hasNextPage).toBe(true);

  await act(async () => {
    await result.current.fetchNextPage();
  });

  expect(mockGetFollowList).toHaveBeenLastCalledWith('friends', { keyword: 'ab', cursor: 9 });
  await waitFor(() => expect(result.current.hasNextPage).toBe(false));
});

test('remove는 그 탭의 모든 검색어 목록에서 줄을 뺀다', async () => {
  // 응답을 붙잡아 두고, 응답 전에 캐시를 본다
  mockRemoveFollower.mockReturnValue(new Promise(() => {}));
  const { client, wrapper } = setup();
  client.setQueryData(followKeys.list('followers', ''), listData([7, 8]));
  client.setQueryData(followKeys.list('followers', 'a'), listData([7]));
  client.setQueryData(followKeys.list('followings', ''), listData([7]));
  const { result } = await renderHook(() => useRemoveFollow('followers'), { wrapper });

  await act(async () => {
    result.current.mutate(7);
  });

  await waitFor(() => expect(idsIn(client, followKeys.list('followers', ''))).toEqual([8]));
  expect(idsIn(client, followKeys.list('followers', 'a'))).toEqual([]);
  expect(idsIn(client, followKeys.list('followings', ''))).toEqual([7]);
  expect(mockRemoveFollower).toHaveBeenCalledWith(7);
});

test('실패하면 목록을 되돌리고 onError를 부른다', async () => {
  const error = new Error('boom');
  mockRemoveFollower.mockRejectedValue(error);
  const onError = jest.fn();
  const { client, wrapper } = setup();
  client.setQueryData(followKeys.list('followers', ''), listData([7, 8]));
  client.setQueryData(followKeys.list('followers', 'a'), listData([7]));
  const { result } = await renderHook(() => useRemoveFollow('followers', { onError }), {
    wrapper,
  });

  await act(async () => {
    result.current.mutate(7);
  });

  await waitFor(() => expect(onError).toHaveBeenCalledWith(error));
  expect(idsIn(client, followKeys.list('followers', ''))).toEqual([7, 8]);
  expect(idsIn(client, followKeys.list('followers', 'a'))).toEqual([7]);
});

test.each([
  ['성공', () => mockUnfollow.mockResolvedValue({})],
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
});

test('followings 탭은 unfollow를 부른다', async () => {
  mockUnfollow.mockResolvedValue({});
  const { wrapper } = setup();
  const { result } = await renderHook(() => useRemoveFollow('followings'), { wrapper });

  await act(async () => {
    result.current.mutate(7);
  });

  await waitFor(() => expect(mockUnfollow).toHaveBeenCalledWith(7));
  expect(mockRemoveFollower).not.toHaveBeenCalled();
});
