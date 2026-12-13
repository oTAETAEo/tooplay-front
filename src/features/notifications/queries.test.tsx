import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { notificationKeys } from '@/shared/api/notifications';

import { deleteNotification, getNotifications, readAllNotifications } from './api';
import {
  notificationListKeys,
  useDeleteNotification,
  useNotificationList,
  useReadAllNotifications,
} from './queries';
import { makeNotification, makeNotificationPage } from './test-utils/notification-fixture';
import type { NotificationPage } from './types';

jest.mock('./api', () => ({
  getNotifications: jest.fn(),
  readAllNotifications: jest.fn(),
  readNotification: jest.fn(),
  deleteNotification: jest.fn(),
}));
const mockGetNotifications = jest.mocked(getNotifications);
const mockReadAll = jest.mocked(readAllNotifications);
const mockDelete = jest.mocked(deleteNotification);

const clients: QueryClient[] = [];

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

const idsIn = (client: QueryClient) =>
  client
    .getQueryData<InfiniteData<NotificationPage>>(notificationListKeys.list())
    ?.pages.flatMap((page) => page.items.map((item) => item.id));

beforeEach(() => jest.clearAllMocks());
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('알림 쿼리', () => {
  test('목록은 다음 커서로 이어 받는다', async () => {
    mockGetNotifications
      .mockResolvedValueOnce(
        makeNotificationPage([makeNotification({ id: 1 })], { nextCursor: 'c2', hasNext: true }),
      )
      .mockResolvedValueOnce(makeNotificationPage([makeNotification({ id: 2 })]));
    const { wrapper, client } = setup();
    const { result } = await renderHook(() => useNotificationList(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // TanStack Query는 읽은 값이 바뀔 때만 다시 그린다. 끝났는지 보려면 먼저 읽어 둔다.
    expect(result.current.hasNextPage).toBe(true);
    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockGetNotifications).toHaveBeenLastCalledWith({ cursor: 'c2' });
    expect(idsIn(client)).toEqual([1, 2]);
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });

  test('모두 읽음이 끝나면 목록 캐시의 알림도 읽음으로 바꾼다(다시 열 때 예전 강조가 남지 않게)', async () => {
    mockReadAll.mockResolvedValueOnce(undefined);
    const { wrapper, client } = setup();
    client.setQueryData(notificationListKeys.list(), {
      pages: [makeNotificationPage([makeNotification({ id: 1, isRead: false })])],
      pageParams: [undefined],
    });
    const { result } = await renderHook(() => useReadAllNotifications(), { wrapper });

    await act(() => result.current.mutateAsync());

    const data = client.getQueryData<InfiniteData<NotificationPage>>(notificationListKeys.list());
    expect(data?.pages[0]?.items[0]?.isRead).toBe(true);
    expect(client.getQueryState(notificationListKeys.unreadWorkouts())).toBeUndefined();
  });

  test('모두 읽음이 끝나면 종의 점을 다시 받는다', async () => {
    mockReadAll.mockResolvedValueOnce(undefined);
    const { wrapper, client } = setup();
    client.setQueryData(notificationKeys.hasUnread(), true);
    const { result } = await renderHook(() => useReadAllNotifications(), { wrapper });

    await act(() => result.current.mutateAsync());

    expect(client.getQueryState(notificationKeys.hasUnread())?.isInvalidated).toBe(true);
  });

  test('지우면 목록에서 먼저 빼고, 실패하면 되돌린다', async () => {
    let reject: (error: Error) => void = () => undefined;
    mockDelete.mockReturnValueOnce(new Promise((_, r) => (reject = r)));
    const onError = jest.fn();
    const { wrapper, client } = setup();
    client.setQueryData(notificationListKeys.list(), {
      pages: [makeNotificationPage([makeNotification({ id: 1 }), makeNotification({ id: 2 })])],
      pageParams: [undefined],
    });
    const { result } = await renderHook(() => useDeleteNotification({ onError }), { wrapper });

    act(() => result.current.mutate(1));
    await waitFor(() => expect(idsIn(client)).toEqual([2]));

    await act(async () => reject(new Error('fail')));
    await waitFor(() => expect(idsIn(client)).toEqual([1, 2]));
    expect(onError).toHaveBeenCalled();
  });
});
