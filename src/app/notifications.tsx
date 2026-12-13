import { router } from 'expo-router';

import { NotificationsScreen } from '@/features/notifications/notifications-screen';

/** 홈 종으로 여는 알림 화면(shared/lib/notification-routes의 openNotifications) */
export default function NotificationsRoute() {
  return <NotificationsScreen onBack={() => router.back()} />;
}
