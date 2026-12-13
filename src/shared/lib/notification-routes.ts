import { router } from 'expo-router';

/** 알림 화면(app/notifications.tsx)을 탭 위에 쌓는다. 홈 머리의 종으로 연다 */
export function openNotifications() {
  router.push('/notifications');
}
