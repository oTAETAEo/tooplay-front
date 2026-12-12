import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { ApiError } from '@/shared/api/client';
import { subscribePostEdits } from '@/shared/api/post-edit-events';
import { shouldRetry } from '@/shared/api/query-client';

import { getPostDetail, likePost, recordPostView, unlikePost } from './api';
import type { PostDetailResponse } from './types';

export const postDetailKeys = {
  all: ['postDetail'] as const,
  detail: (postId: number) => [...postDetailKeys.all, 'detail', postId] as const,
};

/** 글 상세. 열 때마다 다시 받고, 없는 글(POST_001)은 다시 시도하지 않는다. */
export function usePostDetail(postId: number) {
  return useQuery({
    queryKey: postDetailKeys.detail(postId),
    queryFn: () => getPostDetail(postId),
    select: (res) => res.activity,
    staleTime: 0,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.code === 'POST_001') return false;
      return shouldRetry(failureCount, error);
    },
  });
}

/** 글을 열 때 조회수를 한 번 올린다. 실패해도 화면에는 알리지 않는다. */
export function useRecordView(postId: number): void {
  const { mutate } = useMutation({
    mutationFn: (id: number) => recordPostView(id),
    onError: () => undefined,
  });
  const sent = useRef<number | null>(null);

  useEffect(() => {
    if (sent.current === postId) return;
    sent.current = postId;
    mutate(postId);
  }, [postId, mutate]);
}

type ToggleLike = { postId: number; liked: boolean };

function setDetailLiked(queryClient: QueryClient, { postId, liked }: ToggleLike) {
  queryClient.setQueryData<PostDetailResponse>(postDetailKeys.detail(postId), (data) => {
    const social = data?.activity?.social;
    if (!data?.activity || !social || social.isLiked === liked) return data;
    const likeCount = Math.max(0, social.likeCount + (liked ? 1 : -1));
    return {
      ...data,
      activity: { ...data.activity, social: { ...social, isLiked: liked, likeCount } },
    };
  });
}

/**
 * 상세에서 좋아요 누르기/취소. 상세 캐시를 먼저 바꾸고 실패하면 그 동작만 되돌린다.
 * 피드 캐시는 라우트 파일이 `onLikedChange`로 이어 준다(기능끼리 import하지 않는다).
 */
export function useToggleDetailLike({
  onError,
  onLikedChange,
}: {
  onError?: (error: unknown) => void;
  onLikedChange?: (postId: number, liked: boolean) => void;
} = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ postId, liked }: ToggleLike) => (liked ? likePost(postId) : unlikePost(postId)),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: postDetailKeys.detail(variables.postId) });
      setDetailLiked(queryClient, variables);
      onLikedChange?.(variables.postId, variables.liked);
    },
    onError: (error, variables) => {
      setDetailLiked(queryClient, { ...variables, liked: !variables.liked });
      onLikedChange?.(variables.postId, !variables.liked);
      onError?.(error);
    },
  });
}

/** 댓글을 쓰거나 지운 뒤 상세 캐시의 댓글 수를 맞춘다. */
export function adjustDetailCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1) {
  queryClient.setQueryData<PostDetailResponse>(postDetailKeys.detail(postId), (data) => {
    const social = data?.activity?.social;
    if (!data?.activity || !social) return data;
    const commentCount = Math.max(0, social.commentCount + delta);
    return { ...data, activity: { ...data.activity, social: { ...social, commentCount } } };
  });
}

/** 앱 시작 때 한 번 불러, 고친 글의 상세를 다시 받는다(열려 있으면 바로, 아니면 다음에 열 때) */
export function connectPostDetailToPostEdits(queryClient: QueryClient): () => void {
  return subscribePostEdits((postId) => {
    queryClient.invalidateQueries({ queryKey: postDetailKeys.detail(postId) });
  });
}
