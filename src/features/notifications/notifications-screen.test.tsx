import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render as rntlRender,
  screen,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';
import { formatRelativeTime } from '@/shared/lib/date';
import { keepTogether } from '@/shared/lib/keep-together';
import { notificationKeys } from '@/shared/api/notifications';
import { setupI18n } from '@/shared/i18n';
import { colors } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';

import { deleteNotification, getNotifications, readAllNotifications } from './api';
import { NotificationsScreen } from './notifications-screen';
import { makeNotification, makeNotificationPage } from './test-utils/notification-fixture';

// 알림 줄은 워클릿에서 JS를 부를 때 react-native-worklets의 scheduleOnRN을 쓴다. 이 패키지는 네이티브 모듈이
// 있어야 불러올 수 있어 이 테스트에서만 그 자리에서 바로 부르는 목으로 바꾼다. jest.setup.ts에 두면 제스처
// 라이브러리가 워클릿이 있다고 보고 네이티브 연결을 시도해 다른 테스트가 깨진다.
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => unknown, ...args: unknown[]) => fn(...args),
}));
jest.mock('./api', () => ({
  NOTIFICATION_PAGE_SIZE: 20,
  getNotifications: jest.fn(),
  readAllNotifications: jest.fn(),
  readNotification: jest.fn(),
  deleteNotification: jest.fn(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
const mockGetNotifications = jest.mocked(getNotifications);
const mockReadAll = jest.mocked(readAllNotifications);
const mockDelete = jest.mocked(deleteNotification);
type MockSwipeable = { props: Record<string, (...args: unknown[]) => void>; close: jest.Mock };
const swipeables: MockSwipeable[] = jest.requireMock(
  'react-native-gesture-handler/ReanimatedSwipeable',
).__swipeables;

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
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  swipeables.length = 0;
  mockReadAll.mockResolvedValue(undefined);
  mockDelete.mockResolvedValue(undefined);
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

describe('NotificationsScreen', () => {
  test('오늘과 이전 활동 구역 머리, 닉네임이 든 문장이 보인다', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([
        makeNotification({ id: 1, createdAt: new Date().toISOString() }),
        makeNotification({ id: 2, type: 'FOLLOW', createdAt: daysAgo(60) }),
      ]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);

    expect(await screen.findByText('오늘')).toBeOnTheScreen();
    expect(screen.getByText('이전 활동')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /러너님이 회원님의 활동에 좋아요를 눌렀어요/ }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /러너님이 회원님을 팔로우하기 시작했어요/ }),
    ).toBeOnTheScreen();
  });

  test('처음 받은 목록에서 안 읽은 줄만 강조하고 모두 읽음을 한 번 부른다', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([
        makeNotification({ id: 1, isRead: false }),
        makeNotification({ id: 2, isRead: true }),
      ]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);

    // 강조한 줄은 스크린 리더가 "읽지 않음"을 먼저 읽는다
    expect(await screen.findByTestId('notification-row-1')).toHaveAccessibleName(/^읽지 않음/);
    expect(screen.getByTestId('notification-row-2')).not.toHaveAccessibleName(/읽지 않음/);
    await waitFor(() => expect(mockReadAll).toHaveBeenCalledTimes(1));
  });

  test('다시 열면 캐시가 아니라 새로 받은 목록으로 강조하고 모두 읽음을 보낸다', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    clients.push(client);
    const Shared = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    );
    // 처음 열 때는 안 읽은 알림이 없었다
    mockGetNotifications.mockResolvedValue(
      makeNotificationPage([makeNotification({ id: 1, isRead: true })]),
    );
    const first = await rntlRender(<NotificationsScreen onBack={jest.fn()} />, {
      wrapper: Shared,
    });
    await screen.findByRole('button', { name: /좋아요를 눌렀어요/ });
    await first.unmount();
    expect(mockReadAll).not.toHaveBeenCalled();

    // 그 사이 새 알림이 왔다
    mockGetNotifications.mockResolvedValue(
      makeNotificationPage([
        makeNotification({ id: 3, type: 'FOLLOW', isRead: false }),
        makeNotification({ id: 1, isRead: true }),
      ]),
    );
    await rntlRender(<NotificationsScreen onBack={jest.fn()} />, {
      wrapper: Shared,
    });

    expect(await screen.findByTestId('notification-row-3')).toHaveAccessibleName(/^읽지 않음/);
    await waitFor(() => expect(mockReadAll).toHaveBeenCalledTimes(1));
  });

  test('첫 페이지가 모두 읽은 알림이어도 종에 점이 켜져 있었으면 모두 읽음을 보낸다', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    clients.push(client);
    client.setQueryData(notificationKeys.hasUnread(), true);
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([makeNotification({ id: 1, isRead: true })]),
    );
    await rntlRender(<NotificationsScreen onBack={jest.fn()} />, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>
          <ToastProvider>{children}</ToastProvider>
        </QueryClientProvider>
      ),
    });

    await waitFor(() => expect(mockReadAll).toHaveBeenCalledTimes(1));
  });

  test('좋아요 줄을 누르면 글 상세를 연다', async () => {
    mockGetNotifications.mockResolvedValueOnce(makeNotificationPage([makeNotification()]));
    await render(<NotificationsScreen onBack={jest.fn()} />);

    await userEvent.press(await screen.findByRole('button', { name: /좋아요를 눌렀어요/ }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '555' },
    });
  });

  test('댓글 줄은 그 글 상세를 열고 댓글 시트를 띄우게 한다', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([makeNotification({ type: 'COMMENT' })]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);

    await userEvent.press(await screen.findByRole('button', { name: /댓글을 남겼어요/ }));

    // 알림 화면 위에 시트를 띄우지 않고, 글 상세로 가서 그 위에 댓글 시트를 띄운다
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '555', comments: '1' },
    });
  });

  test('팔로우 줄은 그 사람의 프로필을 연다', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([makeNotification({ type: 'FOLLOW', dataUid: null })]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);

    await userEvent.press(await screen.findByRole('button', { name: /팔로우하기 시작했어요/ }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]',
      params: { userId: '2' },
    });
  });

  test('공지 줄은 버튼이 아니고 서버 문구를 보인다', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([
        makeNotification({ type: 'SYSTEM_ALERT', sender: null, messageText: '점검 안내' }),
      ]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);

    expect(await screen.findByText(/점검 안내/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /점검 안내/ })).toBeNull();
  });

  test('같은 알림이 두 번 와도 한 번만 그린다', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([makeNotification({ id: 1 }), makeNotification({ id: 1 })]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);

    expect(await screen.findAllByRole('button', { name: /좋아요를 눌렀어요/ })).toHaveLength(1);
  });

  test('줄을 누르고 있는 동안에도 줄은 불투명해서 아래 깔린 휴지통이 비치지 않는다', async () => {
    mockGetNotifications.mockResolvedValueOnce(makeNotificationPage([makeNotification({ id: 1 })]));
    await render(<NotificationsScreen onBack={jest.fn()} />);
    const row = await screen.findByTestId('notification-row-1');

    // 손가락을 댄 채로(떼지 않은 상태) 눌림 표시를 본다
    await act(async () => {
      fireEvent(row, 'responderGrant', {
        persist: jest.fn(),
        nativeEvent: {
          touches: [],
          changedTouches: [],
          locationX: 0,
          locationY: 0,
          pageX: 0,
          pageY: 0,
          timestamp: 0,
        },
        currentTarget: { measure: jest.fn() },
      });
    });

    expect(row).toHaveStyle({ opacity: 1 });
  });

  test('스크린 리더의 삭제 동작으로 알림을 지운다', async () => {
    mockGetNotifications.mockResolvedValueOnce(makeNotificationPage([makeNotification({ id: 9 })]));
    await render(<NotificationsScreen onBack={jest.fn()} />);

    const row = await screen.findByRole('button', { name: /좋아요를 눌렀어요/ });
    fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });

    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith(9));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /좋아요를 눌렀어요/ })).toBeNull(),
    );
  });

  test('한 줄을 밀어 열면 먼저 열려 있던 줄은 닫힌다(한 번에 한 줄만 열린다)', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([makeNotification({ id: 1 }), makeNotification({ id: 2 })]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);
    await screen.findByTestId('notification-row-2');
    const [first, second] = swipeables;

    await act(async () => first?.props.onSwipeableOpenStartDrag?.('left'));
    await act(async () => first?.props.onSwipeableOpenStartDrag?.('left'));
    expect(first?.close).not.toHaveBeenCalled();

    await act(async () => second?.props.onSwipeableOpenStartDrag?.('left'));
    expect(first?.close).toHaveBeenCalledTimes(1);
    expect(second?.close).not.toHaveBeenCalled();
  });

  test('닫힌 줄은 오른쪽으로 끌어도 밀기가 시작되지 않아 왼쪽 가장자리 뒤로 가기를 막지 않는다', async () => {
    mockGetNotifications.mockResolvedValueOnce(makeNotificationPage([makeNotification({ id: 1 })]));
    await render(<NotificationsScreen onBack={jest.fn()} />);
    await screen.findByTestId('notification-row-1');
    const [row] = swipeables;

    // 닫혀 있으면 오른쪽 끌기로는 밀기가 시작되지 않는다
    expect(row?.props.dragOffsetFromLeft).toBe(Number.MAX_SAFE_INTEGER);

    // 열린 줄은 오른쪽으로 끌어 닫을 수 있다
    await act(async () => row?.props.onSwipeableOpenStartDrag?.('left'));
    expect(row?.props.dragOffsetFromLeft).toBeLessThan(20);

    await act(async () => row?.props.onSwipeableClose?.('right'));
    expect(row?.props.dragOffsetFromLeft).toBe(Number.MAX_SAFE_INTEGER);
  });

  test('다른 줄을 밀어 먼저 열린 줄이 닫히기 시작하면 회색 카드도 바로 없어진다', async () => {
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([makeNotification({ id: 1 }), makeNotification({ id: 2 })]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);
    const firstRow = await screen.findByTestId('notification-row-1');
    const [first, second] = swipeables;

    await act(async () => first?.props.onSwipeableOpenStartDrag?.('left'));
    expect(firstRow).toHaveStyle({ backgroundColor: colors.light.surfaceSubtle });

    // 닫는 애니메이션이 끝나기(onSwipeableClose) 전에 바탕이 돌아간다
    await act(async () => second?.props.onSwipeableOpenStartDrag?.('left'));
    expect(firstRow).not.toHaveStyle({ backgroundColor: colors.light.surfaceSubtle });
    expect(firstRow).toHaveStyle({ borderTopRightRadius: 0 });
  });

  test('시간은 줄 끝에서 가운데가 끊기지 않고, 한국어 문장은 단어 단위로 줄이 바뀐다', async () => {
    const createdAt = daysAgo(3);
    mockGetNotifications.mockResolvedValueOnce(
      makeNotificationPage([makeNotification({ id: 1, createdAt })]),
    );
    await render(<NotificationsScreen onBack={jest.fn()} />);

    const message = await screen.findByTestId('notification-message-1');
    expect(message).toHaveProp('lineBreakStrategyIOS', 'hangul-word');
    // 시간 앞의 띄어쓰기에서만 줄이 바뀔 수 있다. 시간은 통째로 다음 줄로 넘어간다
    expect(
      screen.getByText(` ${keepTogether(formatRelativeTime(createdAt))}`, { normalizer: (s) => s }),
    ).toBeOnTheScreen();
  });

  test('알림이 없으면 빈 화면 문구를 보인다', async () => {
    mockGetNotifications.mockResolvedValueOnce(makeNotificationPage([]));
    await render(<NotificationsScreen onBack={jest.fn()} />);

    expect(await screen.findByText('아직 알림이 없어요')).toBeOnTheScreen();
    expect(mockReadAll).not.toHaveBeenCalled();
  });

  test('불러오지 못하면 다시 시도할 수 있다', async () => {
    mockGetNotifications.mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'network'));
    await render(<NotificationsScreen onBack={jest.fn()} />);

    expect(await screen.findByRole('button', { name: '다시 시도' })).toBeOnTheScreen();
  });

  test('뒤로 가기 버튼', async () => {
    mockGetNotifications.mockResolvedValueOnce(makeNotificationPage([]));
    const onBack = jest.fn();
    await render(<NotificationsScreen onBack={onBack} />);

    await userEvent.press(screen.getByRole('button', { name: '뒤로 가기' }));
    expect(onBack).toHaveBeenCalled();
  });
});
