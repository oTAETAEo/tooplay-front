import { useMutation, useQueryClient } from '@tanstack/react-query';

import { likePost, unlikePost } from '@/shared/api/post-actions';

import { cancelPostQueries, syncPostLiked } from './post-cache';

export type TogglePostLikeVariables = { postId: number; liked: boolean };

/**
 * 글 좋아요 누르기/취소(ADR-0016). 홈 피드, 쇽, 글 상세가 함께 쓴다.
 * 누르자마자 등록된 모든 게시글 캐시(홈, 쇽 목록·단건, 글 상세)를 한꺼번에 바꾸고,
 * 서버가 실패하면 그 동작만 모든 캐시에서 원래대로 되돌린다.
 * 성공해도 목록을 다시 받지 않아 보던 위치와 무작위 순서가 흔들리지 않는다.
 */
export function useTogglePostLike({
  onError,
}: {
  onError?: (error: unknown) => void;
} = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ postId, liked }: TogglePostLikeVariables) =>
      liked ? likePost(postId) : unlikePost(postId),
    onMutate: async ({ postId, liked }) => {
      await cancelPostQueries(queryClient, postId);
      syncPostLiked(queryClient, postId, liked);
    },
    onError: (error, { postId, liked }) => {
      syncPostLiked(queryClient, postId, !liked);
      onError?.(error);
    },
  });
}
