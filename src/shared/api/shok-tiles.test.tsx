import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { notifyPostEdited } from './post-edit-events';
import type { ReactNode } from 'react';

import { api } from './client';
import { notifyPostRemoved } from './post-removal';
import {
  connectShokTilesToPostRemovals,
  getShokExplore,
  isSearchableKeyword,
  searchShoks,
  shokTileKeys,
  shokTileKeysFor,
  useShokTiles,
  connectShokTilesToPostEdits,
} from './shok-tiles';

jest.mock('./client', () => ({ api: { get: jest.fn() } }));
const mockApi = jest.mocked(api);

const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => jest.clearAllMocks());
afterEach(() => client.clear());

const tile = (postId: number) => ({ postId, previewMedia: null, viewCount: null });

describe('쇽 격자 API', () => {
  test('둘러보기는 커서와 크기를 넘긴다', async () => {
    await getShokExplore('abc');

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/shok/explore', {
      params: { cursor: 'abc', size: 30 },
    });
  });

  test('검색은 앞뒤 공백을 뺀 검색어를 보낸다', async () => {
    await searchShoks(' run ');

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/shok/search', {
      params: { keyword: 'run', cursor: undefined, size: 30 },
    });
  });

  test('공백과 #만 있으면 검색할 수 없다', () => {
    expect(isSearchableKeyword('  # ')).toBe(false);
    expect(isSearchableKeyword('')).toBe(false);
    expect(isSearchableKeyword('#run')).toBe(true);
  });

  test('쿼리 키는 출처별이고 검색어는 다듬어 쓴다', () => {
    expect(shokTileKeysFor({})).toEqual(['shokTiles', 'explore']);
    expect(shokTileKeysFor({ keyword: ' run ' })).toEqual(['shokTiles', 'search', 'run']);
  });
});

describe('useShokTiles', () => {
  test('두 번째 페이지에 첫 페이지의 nextCursor를 넘기고, hasNext가 false면 멈춘다', async () => {
    mockApi.get
      .mockResolvedValueOnce({ posts: [tile(1)], nextCursor: 'c1', hasNext: true })
      .mockResolvedValueOnce({ posts: [tile(2)], nextCursor: null, hasNext: false });

    const { result } = await renderHook(() => useShokTiles({}), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockApi.get).toHaveBeenLastCalledWith('/api/v1/post/shok/explore', {
      params: { cursor: 'c1', size: 30 },
    });
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
    expect(result.current.data?.pages).toHaveLength(2);
  });

  test('검색어가 있으면 검색 API를 쓰고 enabled가 false면 부르지 않는다', async () => {
    mockApi.get.mockResolvedValue({ posts: [], nextCursor: null, hasNext: false });

    await renderHook(() => useShokTiles({ keyword: ' run ' }, { enabled: false }), {
      wrapper: Wrapper,
    });
    expect(mockApi.get).not.toHaveBeenCalled();

    await renderHook(() => useShokTiles({ keyword: ' run ' }), { wrapper: Wrapper });
    await waitFor(() =>
      expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/shok/search', {
        params: { keyword: 'run', cursor: undefined, size: 30 },
      }),
    );
  });
});

describe('connectShokTilesToPostRemovals', () => {
  test('아카이브하거나 지운 글을 둘러보기와 검색 격자에서 뺀다', () => {
    const page = { posts: [tile(1), tile(2)], nextCursor: null, hasNext: false };
    client.setQueryData(shokTileKeys.explore(), { pages: [page], pageParams: [undefined] });
    client.setQueryData(shokTileKeys.search('run'), { pages: [page], pageParams: [undefined] });
    const disconnect = connectShokTilesToPostRemovals(client);

    notifyPostRemoved(1);
    disconnect();

    for (const key of [shokTileKeys.explore(), shokTileKeys.search('run')]) {
      const data = client.getQueryData<{ pages: { posts: { postId: number }[] }[] }>(key);
      expect(data?.pages[0]?.posts.map((t) => t.postId)).toEqual([2]);
    }
  });
});

describe('connectShokTilesToPostEdits', () => {
  test('글을 고쳤다는 알림을 받으면 모든 쇽 격자를 다시 받는다', () => {
    const client = new QueryClient();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const disconnect = connectShokTilesToPostEdits(client);

    notifyPostEdited(1);
    disconnect();
    notifyPostEdited(2);

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: shokTileKeys.all });
    client.clear();
  });
});
