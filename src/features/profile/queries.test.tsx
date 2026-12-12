import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { getMyProfileGrid } from './api';
import { useMyProfileGrid } from './queries';

jest.mock('./api', () => ({ getMyProfileGrid: jest.fn() }));
const mockGetMyProfileGrid = jest.mocked(getMyProfileGrid);

const clients: QueryClient[] = [];

// 캐시 정리 타이머(gcTime)가 남으면 jest가 끝나지 않는다. 테스트마다 비운다.
function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => jest.clearAllMocks());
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
