import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { notificationKeys } from '@/shared/api/notifications';

import {
  deleteNotification,
  getNotifications,
  readAllNotifications,
  readNotification,
} from './api';
import type { NotificationCursor, NotificationPage } from './types';

type NotificationListData = InfiniteData<NotificationPage, NotificationCursor | undefined>;

/** 운동 완료 시트가 한 번에 확인하는 안 읽은 새 운동 수. 보통 한두 개다 */
export const UNREAD_WORKOUTS_SIZE = 20;

export const notificationListKeys = {
  list: () => [...notificationKeys.all, 'list'] as const,
  unreadWorkouts: () => [...notificationKeys.all, 'unreadWorkouts'] as const,
};

/** 알림 화면 목록(최신순). 끝은 hasNext로 판단한다 */
export function useNotificationList() {
  return useInfiniteQuery({
    queryKey: notificationListKeys.list(),
    queryFn: ({ pageParam }) => getNotifications({ cursor: pageParam }),
    initialPageParam: undefined as NotificationCursor | undefined,
    getNextPageParam: (last) =>
      last.hasNext && last.nextCursor != null ? last.nextCursor : undefined,
  });
}

/**
 * 알림 화면을 열면 부른다. 끝나면 홈 종의 점을 다시 받는다.
 * 목록은 다시 받지 않는다(화면이 처음 받은 목록으로 안 읽은 줄을 강조하고 있다).
 */
export function useReadAllNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => readAllNotifications(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.hasUnread() }),
  });
}

/** 알림 하나를 지운다. 목록에서 먼저 빼고, 실패하면 되돌린다 */
export function useDeleteNotification({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();
  const key = notificationListKeys.list();

  return useMutation({
    mutationFn: (id: number) => deleteNotification(id),
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<NotificationListData>(key);
      queryClient.setQueryData<NotificationListData>(key, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.filter((item) => item.id !== id),
              })),
            }
          : data,
      );
      return { previous };
    },
    onError: (error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      onError?.(error);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.hasUnread() }),
  });
}

/** 아직 시트로 보여 주지 않은 새 운동(안 읽은 MY_ACTIVITY). 감시 컴포넌트가 확인 때마다 다시 받는다 */
export function useUnreadWorkouts() {
  return useQuery({
    queryKey: notificationListKeys.unreadWorkouts(),
    queryFn: () =>
      getNotifications({ type: 'MY_ACTIVITY', unread: true, size: UNREAD_WORKOUTS_SIZE }),
    staleTime: 0,
  });
}

/**
 * 운동 완료 시트로 보여 준(또는 함께 건너뛴) 알림을 읽음으로 바꾼다. 하나가 실패해도 나머지는 보낸다.
 * 끝나면 홈 종의 점을 다시 받는다.
 */
export function useMarkWorkoutsSeen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: number[]) => {
      await Promise.allSettled(ids.map((id) => readNotification(id)));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.hasUnread() }),
  });
}
