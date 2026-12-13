import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { notificationKeys } from '@/shared/api/notifications';
import { useAppActive } from '@/shared/lib/use-app-active';

import { useMarkWorkoutsSeen, useUnreadWorkouts } from '../queries';
import { canPresentWorkoutSheet } from '../workout-done';

/**
 * 새 운동이 저장됐는지 확인해 "운동 기록 등록 완료" 시트를 띄운다(ADR-0014). 화면은 그리지 않는다.
 * 루트 레이아웃(app/_layout.tsx)에서 로그인한 동안 돈다. 웹소켓 없이 앱을 열 때, 앱이 앞으로 돌아올 때,
 * 홈으로 돌아올 때 알림을 다시 받는다(종의 점도 함께 새로 받는다).
 */
export function WorkoutDoneWatcher() {
  const pathname = usePathname();
  const active = useAppActive();
  const queryClient = useQueryClient();
  const workouts = useUnreadWorkouts();
  const { mutate: markSeen } = useMarkWorkoutsSeen();
  // 이번 실행에서 이미 띄웠거나 읽음으로 보낸 알림. 읽음 요청이 실패해도 같은 알림으로 다시 띄우지 않는다
  const presented = useRef(new Set<number>());
  const previous = useRef({ active, pathname });

  useEffect(() => {
    const before = previous.current;
    previous.current = { active, pathname };
    const cameForward = active && !before.active;
    const backHome = pathname === '/' && before.pathname !== '/';
    if (cameForward || backHome) {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    }
  }, [active, pathname, queryClient]);

  useEffect(() => {
    const fresh = (workouts.data?.items ?? []).filter((item) => !presented.current.has(item.id));
    if (fresh.length === 0 || !canPresentWorkoutSheet(pathname)) return;
    fresh.forEach((item) => presented.current.add(item.id));
    // 가장 최근 운동 하나만 띄우고, 그보다 오래된 안 본 운동은 함께 읽음으로 바꾼다
    markSeen(fresh.map((item) => item.id));
    const latest = fresh[0];
    if (latest?.dataUid != null) {
      router.push({ pathname: '/workout-done', params: { postId: String(latest.dataUid) } });
    }
  }, [workouts.data, pathname, markSeen]);

  return null;
}
