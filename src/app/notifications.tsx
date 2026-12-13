import { router } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';
import { NotificationsScreen } from '@/features/notifications/notifications-screen';

/** 홈 종으로 여는 알림 화면(shared/lib/notification-routes의 openNotifications) */
export default function NotificationsRoute() {
  const myUserId = useSessionStore((state) => state.userId);
  return <NotificationsScreen myUserId={myUserId} onBack={() => router.back()} />;
}
