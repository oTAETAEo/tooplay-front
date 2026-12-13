import {
  deleteToken,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { useQueryClient } from '@tanstack/react-query';
import {
  AndroidImportance,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { notificationKeys } from '@/shared/api/notifications';
import { openNotifications } from '@/shared/lib/notification-routes';

import { registerPushToken } from '../api';
import { readPush } from '../push';
import { useOpenNotificationTarget } from '../use-open-notification-target';
import { noteWorkoutOpenedFromPush } from '../workout-done';

/** 서버(FcmPushNotificationAdapter)가 Android 푸시에 넣는 채널 id */
export const PUSH_CHANNEL_ID = 'default';

/**
 * Android는 서버가 보내는 채널을 먼저 만든다(Android 13은 채널이 있어야 권한 창이 뜬다).
 * 그다음 아직 답하지 않은 권한만 묻는다. 거절해도 토큰은 등록해서, 나중에 설정에서 켜면 바로 받게 한다.
 */
async function preparePermission(channelName: string) {
  if (Platform.OS === 'android') {
    await setNotificationChannelAsync(PUSH_CHANNEL_ID, {
      name: channelName,
      importance: AndroidImportance.HIGH,
    });
  }
  const current = await getPermissionsAsync();
  if (current.status === 'undetermined' && current.canAskAgain) {
    await requestPermissionsAsync();
  }
}

/**
 * 푸시(FCM)를 붙인다(ADR-0015). 화면은 그리지 않는다. 루트 레이아웃(app/_layout.tsx)에서 스플래시가 끝난 뒤 돈다.
 * - 로그인하면 권한을 묻고 이 기기의 FCM 토큰을 서버에 등록한다. 토큰이 바뀌면 다시 등록한다.
 * - 로그아웃하면 기기의 토큰을 지운다. 서버도 로그아웃 때 토큰을 지우지만, 그 요청이 실패해도 지난 회원의
 *   푸시가 오지 않게 한다. 다음 로그인 때 새 토큰을 받는다.
 * - 앱이 앞에 있을 때 받은 푸시는 배너 없이 알림을 다시 받는 신호로 쓴다(종의 점, 운동 완료 시트, ADR-0014 결정 2).
 * - 누른 푸시는 알림 화면에서 그 줄을 누른 것과 같은 곳으로 간다. 갈 곳이 없으면 알림 화면을 연다.
 */
export function PushWatcher({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const openTarget = useOpenNotificationTarget();
  const channelName = t('notifications.push.channelName');
  // 이번 실행에서 로그인한 적이 있는지. 로그인한 채로 껐다 켠 앱을 열 때는 토큰을 지우지 않는다
  const wasSignedIn = useRef(false);
  // 이번 로그인에서 등록했거나 등록 중인 토큰. 처음 설치한 기기는 토큰 받기와 토큰 바뀜 알림이 같은 토큰으로
  // 거의 함께 와서, 그대로 보내면 같은 토큰 등록이 동시에 두 번 가고 서버가 DB 교착으로 500을 낸다
  // (백엔드 fix/fcm-token-deadlock). 같은 토큰은 한 번만 보내고, 실패하면 비워 다음에 다시 보낸다
  const registeredToken = useRef<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    const messaging = getMessaging();
    const register = (token: string) => {
      if (!active || registeredToken.current === token) return;
      registeredToken.current = token;
      registerPushToken(token).catch(() => {
        if (registeredToken.current === token) registeredToken.current = null;
      });
    };
    (async () => {
      await preparePermission(channelName).catch(() => undefined);
      // iOS 시뮬레이터처럼 APNs에 등록하지 못하는 기기는 토큰을 받지 못한다
      const token = await getToken(messaging).catch(() => null);
      if (token) register(token);
    })();
    const stopRefresh = onTokenRefresh(messaging, register);
    return () => {
      active = false;
      stopRefresh();
    };
  }, [signedIn, channelName]);

  useEffect(() => {
    if (signedIn) {
      wasSignedIn.current = true;
      return;
    }
    if (!wasSignedIn.current) return;
    wasSignedIn.current = false;
    // 서버는 로그아웃 때 토큰을 지우니 다음 로그인 때 다시 등록한다
    registeredToken.current = null;
    deleteToken(getMessaging()).catch(() => undefined);
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    const messaging = getMessaging();
    const refresh = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    const open = (message: RemoteMessage | null) => {
      if (!message) return;
      const push = readPush(message.data);
      // 새 운동 푸시로 그 글을 열었으면 운동 완료 시트의 [기록보기]를 누른 것과 같다
      if (push.type === 'MY_ACTIVITY' && push.notificationId != null) {
        noteWorkoutOpenedFromPush(push.notificationId);
      }
      refresh();
      if (!openTarget(push.target)) openNotifications();
    };
    const stopMessage = onMessage(messaging, refresh);
    const stopOpened = onNotificationOpenedApp(messaging, open);
    // 앱이 꺼져 있을 때 누른 푸시. 한 번만 돌려준다
    getInitialNotification(messaging)
      .then(open)
      .catch(() => undefined);
    return () => {
      stopMessage();
      stopOpened();
    };
  }, [signedIn, queryClient, openTarget]);

  return null;
}
