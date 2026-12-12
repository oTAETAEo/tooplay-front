import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import {
  addRecentSearch,
  clearRecentSearches,
  deleteRecentSearch,
  getRecentSearches,
  searchUsers,
} from './api';
import {
  searchKeys,
  useAddRecentSearch,
  useClearRecentSearches,
  useDeleteRecentSearch,
  useRecentSearchPreview,
  useRefreshSearchRelations,
  useUserSearch,
} from './queries';
import type { RecentSearch, RecentSearchPage } from './types';

jest.mock('./api', () => ({
  searchUsers: jest.fn(),
  getRecentSearches: jest.fn(),
  addRecentSearch: jest.fn(),
  deleteRecentSearch: jest.fn(),
  clearRecentSearches: jest.fn(),
}));
const mockSearchUsers = jest.mocked(searchUsers);
const mockGetRecent = jest.mocked(getRecentSearches);
const mockAdd = jest.mocked(addRecentSearch);
const mockDelete = jest.mocked(deleteRecentSearch);
const mockClear = jest.mocked(clearRecentSearches);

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

const keywordItem = (recentId: number): RecentSearch => ({
  recentId,
  searchedAt: '2026-12-12T00:00:00Z',
  type: 'KEYWORD',
  keyword: `kw${recentId}`,
});
const page = (ids: number[]): RecentSearchPage => ({
  items: ids.map(keywordItem),
  nextCursor: null,
  hasNext: false,
});
const allData = (ids: number[]): InfiniteData<RecentSearchPage, string | undefined> => ({
  pages: [page(ids)],
  pageParams: [undefined],
});

beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

test('useUserSearch는 빈 검색어면 부르지 않고, 있으면 커서 없이 부른다', async () => {
  const { wrapper } = setup();
  await renderHook(() => useUserSearch('', true), { wrapper });
  expect(mockSearchUsers).not.toHaveBeenCalled();

  mockSearchUsers.mockResolvedValue({ users: [], nextCursor: null, hasNext: false });
  const { result } = await renderHook(() => useUserSearch('민지', true), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockSearchUsers).toHaveBeenCalledWith('민지', undefined);
});

test('useAddRecentSearch는 성공하면 최근 검색을 무효화하고, 실패해도 던지지 않는다', async () => {
  mockGetRecent.mockResolvedValue(page([1]));
  const { client, wrapper } = setup();
  const preview = await renderHook(() => useRecentSearchPreview(), { wrapper });
  await waitFor(() => expect(preview.result.current.isSuccess).toBe(true));

  mockAdd.mockResolvedValueOnce({});
  mockGetRecent.mockResolvedValue(page([2, 1]));
  const { result } = await renderHook(() => useAddRecentSearch(), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ type: 'KEYWORD', keyword: 'a' });
  });
  await waitFor(() =>
    expect(client.getQueryData<RecentSearchPage>(searchKeys.recent('preview'))?.items).toHaveLength(
      2,
    ),
  );

  mockAdd.mockRejectedValueOnce(new Error('x'));
  await act(async () => {
    result.current.mutate({ type: 'KEYWORD', keyword: 'b' });
  });
  await waitFor(() => expect(result.current.isError).toBe(true));
});

test('useDeleteRecentSearch는 두 캐시에서 먼저 빼고, 실패하면 같은 자리로 되돌린다', async () => {
  const { client, wrapper } = setup();
  client.setQueryData(searchKeys.recent('preview'), page([1, 2, 3]));
  client.setQueryData(searchKeys.recent('all'), allData([1, 2, 3, 4]));
  let rejectDelete!: (error: Error) => void;
  mockDelete.mockReturnValue(new Promise((_, reject) => (rejectDelete = reject)));
  const onError = jest.fn();
  const { result } = await renderHook(() => useDeleteRecentSearch({ onError }), { wrapper });

  await act(async () => {
    result.current.mutate(2);
  });
  const ids = (key: 'preview' | 'all') => {
    const data = client.getQueryData<RecentSearchPage | InfiniteData<RecentSearchPage>>(
      searchKeys.recent(key),
    );
    const pages = data && 'pages' in data ? data.pages : data ? [data] : [];
    return pages.flatMap((p) => p.items.map((item) => item.recentId));
  };
  expect(ids('preview')).toEqual([1, 3]);
  expect(ids('all')).toEqual([1, 3, 4]);

  await act(async () => {
    rejectDelete(new Error('fail'));
  });
  await waitFor(() => expect(onError).toHaveBeenCalled());
  expect(ids('preview')).toEqual([1, 2, 3]);
  expect(ids('all')).toEqual([1, 2, 3, 4]);
});

test('useClearRecentSearches는 성공하면 두 캐시를 빈 목록으로 만든다', async () => {
  const { client, wrapper } = setup();
  client.setQueryData(searchKeys.recent('preview'), page([1, 2]));
  client.setQueryData(searchKeys.recent('all'), allData([1, 2]));
  mockClear.mockResolvedValue({});
  const cancelQueries = jest.spyOn(client, 'cancelQueries');
  const { result } = await renderHook(() => useClearRecentSearches(), { wrapper });
  await act(async () => {
    await result.current.mutateAsync();
  });
  // 날아가는 최근 검색 요청이 지운 줄을 되살리지 못하게 먼저 취소한다
  expect(cancelQueries).toHaveBeenCalledWith({ queryKey: searchKeys.recentAll() });
  expect(client.getQueryData<RecentSearchPage>(searchKeys.recent('preview'))?.items).toEqual([]);
  expect(
    client.getQueryData<InfiniteData<RecentSearchPage>>(searchKeys.recent('all'))?.pages[0]?.items,
  ).toEqual([]);
});

test('useRefreshSearchRelations는 최근 검색과 사람 검색만 무효화하고, 같은 함수를 돌려준다', async () => {
  const { client, wrapper } = setup();
  client.setQueryData(searchKeys.recent('preview'), page([1]));
  client.setQueryData(searchKeys.recent('all'), allData([1]));
  client.setQueryData(searchKeys.users('mi'), {
    pages: [{ users: [], nextCursor: null, hasNext: false }],
    pageParams: [undefined],
  });
  const otherKey = ['shokTiles', 'explore'];
  client.setQueryData(otherKey, { pages: [], pageParams: [] });

  const { result, rerender } = await renderHook(() => useRefreshSearchRelations(), { wrapper });
  const first = result.current;
  await rerender({});
  expect(result.current).toBe(first);

  await act(async () => result.current());

  const invalidated = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;
  expect(invalidated(searchKeys.recent('preview'))).toBe(true);
  expect(invalidated(searchKeys.recent('all'))).toBe(true);
  expect(invalidated(searchKeys.users('mi'))).toBe(true);
  expect(invalidated(otherKey)).toBe(false);
});
