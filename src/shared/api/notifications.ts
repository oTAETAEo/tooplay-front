import { useQuery } from '@tanstack/react-query';

import { api } from './client';

/**
 * 알림 공통 부분(ADR-0014). 홈 머리의 종이 쓰므로 shared에 두고, 목록·읽음·삭제는 features/notifications에 둔다.
 * 알림 쿼리 키는 모두 'notifications'로 시작해서, 앱이 앞으로 올 때 한 번에 무효화한다.
 */
export const notificationKeys = {
  all: ['notifications'] as const,
  hasUnread: () => [...notificationKeys.all, 'hasUnread'] as const,
};

/** 안 읽은 알림이 하나라도 있는지(GET /api/v2/notification/check). 개수는 주지 않는다 */
export async function getHasUnreadNotifications() {
  const data = await api.get<{ hasUnread: boolean }>('/api/v2/notification/check');
  return data.hasUnread;
}

/** 홈 종의 빨간 점 */
export function useHasUnreadNotifications() {
  return useQuery({ queryKey: notificationKeys.hasUnread(), queryFn: getHasUnreadNotifications });
}
