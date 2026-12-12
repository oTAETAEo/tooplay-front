import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { subscribePostRemovals } from '@/shared/api/post-removal';

/**
 * 보고 있는 글을 아카이브하거나 지우면 화면을 닫는다(글 상세). 메뉴 시트가 위에 떠 있는 동안에는 기다렸다가
 * 시트가 닫혀 이 화면이 다시 보일 때 `leave`를 한 번 부른다(시트와 화면을 한꺼번에 닫으면 이동이 꼬인다).
 */
export function useLeaveWhenPostRemoved(postId: number, leave: () => void) {
  const focused = useIsFocused();
  const [removed, setRemoved] = useState(false);
  const left = useRef(false);

  useEffect(
    () =>
      subscribePostRemovals((removedId) => {
        if (removedId === postId) setRemoved(true);
      }),
    [postId],
  );

  useEffect(() => {
    if (!removed || !focused || left.current) return;
    left.current = true;
    leave();
  }, [removed, focused, leave]);
}
