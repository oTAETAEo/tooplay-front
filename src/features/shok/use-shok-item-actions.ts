import { useCallback } from 'react';

import { useTogglePostLike } from '@/shared/entities/post';
import { getErrorMessage } from '@/shared/i18n';
import { useOpenPost } from '@/shared/lib/post-routes';
import { openProfile } from '@/shared/lib/profile-routes';
import { useToast } from '@/shared/ui';

import { useToggleFollow } from './queries';

/**
 * 쇽 글 한 장(ShokItem)의 버튼이 부르는 동작. 쇽 탭과 이어 보기가 같게 움직인다.
 * 좋아요·팔로우가 실패하면 되돌리고 토스트로 알린다.
 */
export function useShokItemActions() {
  const toast = useToast();
  const showMutationError = (error: unknown) => toast.show(getErrorMessage(error));
  const toggleLike = useTogglePostLike({ onError: showMutationError });
  const toggleFollow = useToggleFollow({ onError: showMutationError });
  const { mutate: like } = toggleLike;
  const { mutate: follow } = toggleFollow;
  const onOpen = useOpenPost();

  const onToggleLike = useCallback(
    (postId: number, liked: boolean) => like({ postId, liked }),
    [like],
  );
  const onToggleFollow = useCallback(
    (userId: number, following: boolean) => follow({ userId, following }),
    [follow],
  );

  return { onToggleLike, onToggleFollow, onOpen, onAuthorPress: openProfile };
}
