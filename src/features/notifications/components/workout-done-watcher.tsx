import { useQueryClient } from '@tanstack/react-query';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { notificationKeys } from '@/shared/api/notifications';
import { parseServerDate } from '@/shared/lib/date';
import { useAppActive } from '@/shared/lib/use-app-active';

import { useMarkWorkoutsSeen, useUnreadWorkouts } from '../queries';
import { canPresentWorkoutSheet, newestWorkoutOpenedFromPush } from '../workout-done';

/** 이보다 오래된 새 운동은 시트 없이 읽음으로만 바꾼다(오래 쌓인 안 읽은 운동 알림으로 시트가 뜨지 않게) */
const WORKOUT_SHEET_MAX_AGE_MS = 24 * 60 * 60 * 1000;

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
  // 이번 실행에서 시트로 띄운 가장 최근 알림 id
  const newestPresented = useRef(0);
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
    // 받은 알림은 모두 읽음으로 바꾸고, 시트는 가장 최근 운동 하나로만 띄운다.
    // 이미 띄운 것보다 오래된 운동(한 번에 받는 수를 넘겨 다음 확인에 온 것), 푸시를 눌러 이미 연 운동과
    // 그보다 오래된 운동, 하루가 지난 운동은 띄우지 않는다
    markSeen(fresh.map((item) => item.id));
    const latest = fresh[0];
    const shownUpTo = Math.max(newestPresented.current, newestWorkoutOpenedFromPush());
    if (!latest || latest.dataUid == null || latest.id <= shownUpTo) return;
    newestPresented.current = latest.id;
    const age = Date.now() - parseServerDate(latest.createdAt).getTime();
    if (age > WORKOUT_SHEET_MAX_AGE_MS) return;
    router.push({ pathname: '/workout-done', params: { postId: String(latest.dataUid) } });
  }, [workouts.data, pathname, markSeen]);

  return null;
}
