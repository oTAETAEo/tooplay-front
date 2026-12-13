import {
  deleteToken,
  getInitialNotification,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react-native';
import {
  AndroidImportance,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  type NotificationPermissionsStatus,
} from 'expo-notifications';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { notificationKeys } from '@/shared/api/notifications';
import { setupI18n } from '@/shared/i18n';

import { registerPushToken } from '../api';
import { newestWorkoutOpenedFromPush } from '../workout-done';
import { PushWatcher } from './push-watcher';

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(),
  deleteToken: jest.fn(),
  onTokenRefresh: jest.fn(),
  onMessage: jest.fn(),
  onNotificationOpenedApp: jest.fn(),
  getInitialNotification: jest.fn(),
}));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: { HIGH: 4 },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../api', () => ({ registerPushToken: jest.fn() }));

const mockGetToken = jest.mocked(getToken);
const mockDeleteToken = jest.mocked(deleteToken);
const mockOnTokenRefresh = jest.mocked(onTokenRefresh);
const mockOnMessage = jest.mocked(onMessage);
const mockOnOpened = jest.mocked(onNotificationOpenedApp);
const mockInitial = jest.mocked(getInitialNotification);
const mockRegister = jest.mocked(registerPushToken);
const mockGetPermissions = jest.mocked(getPermissionsAsync);
const mockRequestPermissions = jest.mocked(requestPermissionsAsync);
const mockSetChannel = jest.mocked(setNotificationChannelAsync);

type Listener = (value: never) => unknown;
/** 등록한 리스너를 꺼내 부른다. 리스너가 없으면 실패한다 */
function lastListener(mock: { mock: { calls: unknown[][] } }) {
  const call = mock.mock.calls.at(-1);
  if (!call) throw new Error('listener not registered');
  return call[1] as Listener;
}

let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const unsubscribers = { refresh: jest.fn(), message: jest.fn(), opened: jest.fn() };
const originalOS = Platform.OS;

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  Platform.OS = 'ios';
  mockGetPermissions.mockResolvedValue({
    status: 'undetermined',
    canAskAgain: true,
  } as NotificationPermissionsStatus);
  mockRequestPermissions.mockResolvedValue({
    status: 'granted',
  } as NotificationPermissionsStatus);
  mockGetToken.mockResolvedValue('token-1');
  mockDeleteToken.mockResolvedValue(undefined);
  mockRegister.mockResolvedValue(undefined);
  mockInitial.mockResolvedValue(null);
  mockOnTokenRefresh.mockReturnValue(unsubscribers.refresh);
  mockOnMessage.mockReturnValue(unsubscribers.message);
  mockOnOpened.mockReturnValue(unsubscribers.opened);
});
afterEach(() => {
  client.clear();
  Platform.OS = originalOS;
});

describe('PushWatcher 등록', () => {
  test('로그인하면 권한을 묻고 FCM 토큰을 서버에 등록한다', async () => {
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith('token-1'));
    expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
    // iOS에는 알림 채널이 없다
    expect(mockSetChannel).not.toHaveBeenCalled();
  });

  test('이미 답한 권한은 다시 묻지 않고, 거절했어도 토큰은 등록한다(나중에 설정에서 켜면 바로 받게)', async () => {
    mockGetPermissions.mockResolvedValue({
      status: 'denied',
      canAskAgain: false,
    } as NotificationPermissionsStatus);
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith('token-1'));
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  test('Android는 서버가 보내는 채널(default)을 먼저 만들고 권한을 묻는다', async () => {
    Platform.OS = 'android';
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await waitFor(() => expect(mockRegister).toHaveBeenCalled());
    expect(mockSetChannel).toHaveBeenCalledWith('default', {
      name: '알림',
      importance: AndroidImportance.HIGH,
    });
    expect(mockSetChannel.mock.invocationCallOrder[0]).toBeLessThan(
      mockRequestPermissions.mock.invocationCallOrder[0] ?? 0,
    );
  });

  test('토큰을 받지 못하면(시뮬레이터 등) 등록하지 않는다', async () => {
    mockGetToken.mockRejectedValue(new Error('messaging/unregistered'));
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await waitFor(() => expect(mockGetToken).toHaveBeenCalled());
    expect(mockRegister).not.toHaveBeenCalled();
  });

  test('토큰이 바뀌면 새 토큰을 등록한다', async () => {
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });
    await waitFor(() => expect(mockRegister).toHaveBeenCalledWith('token-1'));

    await act(async () => {
      await lastListener(mockOnTokenRefresh)('token-2' as never);
    });
    expect(mockRegister).toHaveBeenCalledWith('token-2');
  });

  test('같은 토큰은 한 번만 보낸다(같은 토큰 등록이 동시에 두 번 오면 서버가 DB 교착으로 500을 낸다)', async () => {
    let resolveToken: (token: string) => void = () => undefined;
    mockGetToken.mockReturnValue(new Promise((resolve) => (resolveToken = resolve)));
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });
    await waitFor(() => expect(mockOnTokenRefresh).toHaveBeenCalled());

    // 처음 설치한 기기는 토큰 받기와 토큰 바뀜 알림이 같은 토큰으로 거의 함께 온다
    await act(async () => {
      lastListener(mockOnTokenRefresh)('token-1' as never);
      resolveToken('token-1');
    });
    await waitFor(() => expect(mockGetToken).toHaveBeenCalled());
    await act(async () => {});

    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(mockRegister).toHaveBeenCalledWith('token-1');
  });

  test('등록이 실패한 토큰은 다음에 다시 보낸다', async () => {
    mockRegister.mockRejectedValueOnce(new Error('network'));
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });
    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));

    await act(async () => {
      lastListener(mockOnTokenRefresh)('token-1' as never);
    });
    expect(mockRegister).toHaveBeenCalledTimes(2);
  });

  test('로그아웃했다가 다시 로그인하면 같은 토큰이라도 다시 등록한다(서버가 로그아웃 때 지웠다)', async () => {
    const view = await render(<PushWatcher signedIn />, { wrapper: Wrapper });
    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));

    await view.rerender(<PushWatcher signedIn={false} />);
    await view.rerender(<PushWatcher signedIn />);

    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(2));
  });

  test('로그인하지 않았으면 아무것도 하지 않는다', async () => {
    await render(<PushWatcher signedIn={false} />, { wrapper: Wrapper });

    expect(mockGetPermissions).not.toHaveBeenCalled();
    expect(mockOnMessage).not.toHaveBeenCalled();
    expect(mockDeleteToken).not.toHaveBeenCalled();
  });

  test('로그아웃하면 기기의 토큰을 지우고 듣기를 멈춘다', async () => {
    const view = await render(<PushWatcher signedIn />, { wrapper: Wrapper });
    await waitFor(() => expect(mockRegister).toHaveBeenCalled());

    await view.rerender(<PushWatcher signedIn={false} />);

    await waitFor(() => expect(mockDeleteToken).toHaveBeenCalledTimes(1));
    expect(unsubscribers.refresh).toHaveBeenCalled();
    expect(unsubscribers.message).toHaveBeenCalled();
    expect(unsubscribers.opened).toHaveBeenCalled();
  });
});

describe('PushWatcher 받기와 누르기', () => {
  test('앱이 앞에 있을 때 받은 푸시는 알림을 다시 받게 한다(종의 점, 운동 완료 시트)', async () => {
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await act(async () => {
      lastListener(mockOnMessage)({ data: { type: 'LIKE' } } as never);
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: notificationKeys.all });
    expect(router.push).not.toHaveBeenCalled();
  });

  test('누른 푸시는 알림 화면과 같은 곳으로 간다: 댓글은 그 글 상세 위 댓글 시트', async () => {
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await act(async () => {
      lastListener(mockOnOpened)({
        data: { type: 'COMMENT', notificationId: '5', dataUid: '30' },
      } as never);
    });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '30', comments: '1' },
    });
  });

  test('팔로우 푸시는 보낸 사람 프로필로 간다', async () => {
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await act(async () => {
      lastListener(mockOnOpened)({ data: { type: 'FOLLOW', senderUserUid: '42' } } as never);
    });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/user/[userId]',
      params: { userId: '42' },
    });
  });

  test('갈 곳이 없는 푸시(시스템 알림)는 알림 화면을 연다', async () => {
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await act(async () => {
      lastListener(mockOnOpened)({ data: { type: 'SYSTEM_ALERT' } } as never);
    });
    expect(router.push).toHaveBeenCalledWith('/notifications');
  });

  test('푸시를 눌러 앱을 켰으면 그 푸시의 글을 연다', async () => {
    mockInitial.mockResolvedValue({ data: { type: 'LIKE', dataUid: '9' } } as never);
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({
        pathname: '/post/[postId]',
        params: { postId: '9' },
      }),
    );
  });

  test('새 운동 푸시를 누르면 그 글을 열고, 같은 운동으로 운동 완료 시트를 다시 띄우지 않게 남긴다', async () => {
    await render(<PushWatcher signedIn />, { wrapper: Wrapper });

    await act(async () => {
      lastListener(mockOnOpened)({
        data: { type: 'MY_ACTIVITY', notificationId: '77', dataUid: '700' },
      } as never);
    });
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '700' },
    });
    expect(newestWorkoutOpenedFromPush()).toBe(77);
  });
});
