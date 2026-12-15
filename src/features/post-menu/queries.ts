import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/shared/api/client';
import { syncPostRemoved } from '@/shared/entities/post';

import { archivePost, deletePost } from './api';

/** 이미 아카이브된 글을 다시 아카이브하면 오는 코드 */
const ALREADY_ARCHIVED = 'POST_024';

/** 글을 아카이브한다. 되면 모든 목록 캐시에서 빼고 열려 있는 상세도 닫히게 알린다(ADR-0016). */
export function useArchivePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: number) => archivePost(postId),
    onSuccess: (_data, postId) => syncPostRemoved(queryClient, postId),
  });
}

/**
 * 글을 영구 삭제한다. 백엔드는 아카이브된 글만 지우므로 아카이브한 다음 지운다.
 * 아카이브까지 되고 삭제가 실패해도 글은 아카이브에 있어 목록에서는 빠지니 캐시에서 뺀 뒤 에러를 던진다.
 */
export function useDeletePostPermanently() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: number) => {
      try {
        await archivePost(postId);
      } catch (error) {
        if (!(error instanceof ApiError && error.code === ALREADY_ARCHIVED)) throw error;
      }
      try {
        await deletePost(postId);
      } finally {
        syncPostRemoved(queryClient, postId);
      }
    },
  });
}
