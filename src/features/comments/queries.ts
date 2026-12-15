import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { syncPostCommentCount } from '@/shared/entities/post';

import { createComment, deleteComment, getComments, reportComment } from './api';
import type { CommentPage } from './types';

export const commentKeys = {
  all: ['comments'] as const,
  list: (postId: number) => [...commentKeys.all, 'list', postId] as const,
};

type CommentsData = InfiniteData<CommentPage, string | null>;

/** 글의 댓글 목록. 아래로 내리면 다음 페이지를 붙인다. */
export function useComments(postId: number) {
  return useInfiniteQuery({
    queryKey: commentKeys.list(postId),
    queryFn: ({ pageParam }) => getComments(postId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.hasNext ? last.nextCursor : undefined),
  });
}

/**
 * 댓글 쓰기. 성공하면 목록을 첫 페이지부터 다시 받아 새 댓글이 맨 위에 보이게 한다.
 * resetQueries는 받는 동안 목록을 비워 화면이 로딩으로 깜빡이므로, 첫 페이지만 남기고 그 페이지를 다시 받는다.
 */
export function useCreateComment(postId: number, { onSuccess }: { onSuccess?: () => void } = {}) {
  const queryClient = useQueryClient();
  const queryKey = commentKeys.list(postId);

  return useMutation({
    mutationFn: (content: string) => createComment(postId, content),
    onSuccess: async () => {
      syncPostCommentCount(queryClient, postId, 1);
      queryClient.setQueryData<CommentsData>(queryKey, (data) =>
        data ? { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) } : data,
      );
      await queryClient.refetchQueries({ queryKey });
      onSuccess?.();
    },
  });
}

function withoutComment(data: CommentsData | undefined, commentId: number) {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      comments: page.comments.filter((comment) => comment.id !== commentId),
    })),
  };
}

/** 댓글 지우기. 누르자마자 목록에서 빼고(낙관적 업데이트), 서버가 실패하면 되돌린다. */
export function useDeleteComment(
  postId: number,
  { onSuccess, onError }: { onSuccess?: () => void; onError?: (error: unknown) => void } = {},
) {
  const queryClient = useQueryClient();
  const queryKey = commentKeys.list(postId);

  return useMutation({
    mutationFn: (commentId: number) => deleteComment(postId, commentId),
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<CommentsData>(queryKey);
      queryClient.setQueryData<CommentsData>(queryKey, (data) => withoutComment(data, commentId));
      return { previous };
    },
    onError: (error, _commentId, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      onError?.(error);
    },
    onSuccess: () => {
      syncPostCommentCount(queryClient, postId, -1);
      onSuccess?.();
    },
  });
}

export function useReportComment(postId: number) {
  return useMutation({
    mutationFn: (commentId: number) => reportComment(postId, commentId),
  });
}
