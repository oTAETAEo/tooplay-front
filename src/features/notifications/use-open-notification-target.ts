import { useCallback } from 'react';

import { useOpenPost } from '@/shared/lib/post-routes';
import { openProfile } from '@/shared/lib/profile-routes';

import type { NotificationTarget } from './presentation';

/**
 * 알림의 갈 곳(presentation.ts의 target)을 여는 함수. 알림 화면의 줄과 누른 푸시가 같은 곳으로 가게 함께 쓴다.
 * 열었으면 true, 갈 곳이 없으면(null) false를 돌려준다.
 */
export function useOpenNotificationTarget() {
  const openPost = useOpenPost();
  return useCallback(
    (target: NotificationTarget) => {
      if (!target) return false;
      if (target.screen === 'post') openPost(target.postId);
      // 댓글은 알림 화면 위가 아니라 그 글 상세 위에 시트로 띄운다(인스타그램처럼)
      else if (target.screen === 'comments') openPost(target.postId, { comments: true });
      else openProfile(target.userId);
      return true;
    },
    [openPost],
  );
}
