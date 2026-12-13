import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { getNotifications, readNotification } from '../api';
import { makeNotification, makeNotificationPage } from '../test-utils/notification-fixture';
import { WorkoutDoneWatcher } from './workout-done-watcher';

let mockPathname = '/';
let mockActive = true;
let mockNewestFromPush = 0;
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, usePathname: () => mockPathname }));
jest.mock('@/shared/lib/use-app-active', () => ({ useAppActive: () => mockActive }));
jest.mock('../api', () => ({
  getNotifications: jest.fn(),
  readNotification: jest.fn(),
  readAllNotifications: jest.fn(),
  deleteNotification: jest.fn(),
}));
jest.mock('../workout-done', () => ({
  ...jest.requireActual('../workout-done'),
  newestWorkoutOpenedFromPush: () => mockNewestFromPush,
}));
const mockGetNotifications = jest.mocked(getNotifications);
const mockRead = jest.mocked(readNotification);

// 다시 그려도(rerender) 같은 캐시를 쓰도록 테스트마다 하나만 만든다
let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const workouts = () =>
  makeNotificationPage([
    makeNotification({ id: 11, type: 'MY_ACTIVITY', sender: null, dataUid: 700, isRead: false }),
    makeNotification({ id: 10, type: 'MY_ACTIVITY', sender: null, dataUid: 600, isRead: false }),
  ]);

beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  mockPathname = '/';
  mockActive = true;
  mockNewestFromPush = 0;
  mockRead.mockResolvedValue(undefined);
});
afterEach(() => client.clear());

describe('WorkoutDoneWatcher', () => {
  test('안 읽은 새 운동이 있으면 가장 최근 글로 시트를 열고 받은 알림을 모두 읽음으로 바꾼다', async () => {
    mockGetNotifications.mockResolvedValue(workouts());
    await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({
        pathname: '/workout-done',
        params: { postId: '700' },
      }),
    );
    expect(mockGetNotifications).toHaveBeenCalledWith({
      type: 'MY_ACTIVITY',
      unread: true,
      size: 20,
    });
    await waitFor(() => expect(mockRead).toHaveBeenCalledTimes(2));
    expect(mockRead).toHaveBeenCalledWith(11);
    expect(mockRead).toHaveBeenCalledWith(10);
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  test('새 운동이 없으면 열지 않는다', async () => {
    mockGetNotifications.mockResolvedValue(makeNotificationPage([]));
    await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });

    await waitFor(() => expect(mockGetNotifications).toHaveBeenCalled());
    expect(router.push).not.toHaveBeenCalled();
  });

  test('편집 화면에서는 열지 않다가 나오면 연다', async () => {
    mockPathname = '/post/3/edit';
    mockGetNotifications.mockResolvedValue(workouts());
    const view = await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });

    await waitFor(() => expect(mockGetNotifications).toHaveBeenCalled());
    expect(router.push).not.toHaveBeenCalled();

    mockPathname = '/post/3';
    await view.rerender(<WorkoutDoneWatcher />);

    await waitFor(() => expect(router.push).toHaveBeenCalledTimes(1));
  });

  test('읽음 요청이 실패해도 같은 알림으로 다시 열지 않는다', async () => {
    mockRead.mockRejectedValue(new Error('fail'));
    mockGetNotifications.mockResolvedValue(workouts());
    const view = await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });
    await waitFor(() => expect(router.push).toHaveBeenCalledTimes(1));

    // 앱이 뒤로 갔다 돌아와 다시 확인해도 서버는 아직 안 읽음으로 준다
    mockActive = false;
    await view.rerender(<WorkoutDoneWatcher />);
    mockActive = true;
    await view.rerender(<WorkoutDoneWatcher />);

    await waitFor(() => expect(mockGetNotifications).toHaveBeenCalledTimes(2));
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  test('앱이 앞으로 돌아오면 다시 확인한다', async () => {
    mockGetNotifications.mockResolvedValue(makeNotificationPage([]));
    const view = await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });
    await waitFor(() => expect(mockGetNotifications).toHaveBeenCalledTimes(1));

    mockActive = false;
    await view.rerender(<WorkoutDoneWatcher />);
    mockGetNotifications.mockResolvedValue(workouts());
    mockActive = true;
    await view.rerender(<WorkoutDoneWatcher />);

    await waitFor(() => expect(router.push).toHaveBeenCalledTimes(1));
  });

  test('다른 화면에서 홈으로 돌아오면 다시 확인한다', async () => {
    mockPathname = '/notifications';
    mockGetNotifications.mockResolvedValue(makeNotificationPage([]));
    const view = await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });
    await waitFor(() => expect(mockGetNotifications).toHaveBeenCalledTimes(1));

    mockPathname = '/';
    await view.rerender(<WorkoutDoneWatcher />);

    await waitFor(() => expect(mockGetNotifications).toHaveBeenCalledTimes(2));
  });

  test('안 읽은 운동이 한 번에 받는 수보다 많아도 이미 띄운 것보다 오래된 운동으로는 다시 띄우지 않는다', async () => {
    const page = (from: number, to: number) =>
      makeNotificationPage(
        Array.from({ length: from - to + 1 }, (_, index) =>
          makeNotification({
            id: from - index,
            type: 'MY_ACTIVITY',
            sender: null,
            dataUid: 1000 + from - index,
            isRead: false,
          }),
        ),
        { hasNext: to > 1, nextCursor: to > 1 ? 'next' : null },
      );
    mockGetNotifications.mockResolvedValue(page(40, 21));
    const view = await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });
    await waitFor(() => expect(router.push).toHaveBeenCalledTimes(1));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/workout-done',
      params: { postId: '1040' },
    });

    // 다시 확인하면 서버는 그보다 오래된 20개를 준다
    mockGetNotifications.mockResolvedValue(page(20, 1));
    mockActive = false;
    await view.rerender(<WorkoutDoneWatcher />);
    mockActive = true;
    await view.rerender(<WorkoutDoneWatcher />);

    await waitFor(() => expect(mockRead).toHaveBeenCalledWith(20));
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  test('하루보다 오래된 운동은 시트 없이 읽음으로만 바꾼다', async () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    mockGetNotifications.mockResolvedValue(
      makeNotificationPage([
        makeNotification({
          id: 5,
          type: 'MY_ACTIVITY',
          sender: null,
          dataUid: 50,
          isRead: false,
          createdAt: twoDaysAgo,
        }),
      ]),
    );
    await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });

    await waitFor(() => expect(mockRead).toHaveBeenCalledWith(5));
    expect(router.push).not.toHaveBeenCalled();
  });

  test('푸시를 눌러 이미 연 운동(과 그보다 오래된 운동)은 시트 없이 읽음으로만 바꾼다', async () => {
    mockNewestFromPush = 11;
    mockGetNotifications.mockResolvedValue(workouts());
    await render(<WorkoutDoneWatcher />, { wrapper: Wrapper });

    await waitFor(() => expect(mockRead).toHaveBeenCalledTimes(2));
    expect(router.push).not.toHaveBeenCalled();
  });
});
