import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';

import { WorkoutDoneSheetScreen } from '@/features/notifications/workout-done-sheet-screen';
import { useOpenPost } from '@/shared/lib/post-routes';
import { parseRouteId } from '@/shared/lib/route-params';

/**
 * 새 운동이 저장되면 감시 컴포넌트(WorkoutDoneWatcher)가 띄우는 "운동 기록 등록 완료" 시트. `?postId=`는 그 운동 글.
 * 기록보기는 시트가 다 내려간 뒤 시트 라우트를 닫고 글 상세를 연다(글 메뉴 시트의 수정하기와 같은 방식).
 */
export default function WorkoutDoneRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const id = parseRouteId(postId);
  const openPost = useOpenPost();
  const viewAfterClose = useRef(false);

  return (
    <WorkoutDoneSheetScreen
      onView={() => {
        viewAfterClose.current = true;
      }}
      onClose={() => {
        router.back();
        if (viewAfterClose.current && id !== null) openPost(id);
      }}
    />
  );
}
