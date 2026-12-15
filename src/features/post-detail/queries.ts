import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { ApiError } from '@/shared/api/client';
import { recordPostView } from '@/shared/api/post-actions';
import { shouldRetry } from '@/shared/api/query-client';
import {
  findCachedPostMap,
  registerPostCache,
  withCommentDelta,
  withLike,
} from '@/shared/entities/post';

import { getPostDetail } from './api';
import type { PostDetail, PostDetailResponse } from './types';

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

/**
 * 상세 API가 자세한 경로가 없는 옛 글에 지도를 비워 줄 때 대신 쓸 경로.
 * 이미 받아 둔 피드 캐시에 같은 글의 경로가 있으면 상세 지도 모양으로 맞춰 돌려준다.
 */
export function useCachedPostFallbackMap(postId: number): PostDetail['map'] {
  const queryClient = useQueryClient();
  const cached = findCachedPostMap(queryClient, postId);
  if (!cached?.encodedPolyline) return null;
  return {
    encoded_polyline: cached.encodedPolyline,
    start: cached.start,
    end: cached.end,
  };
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

function setDetailLiked(queryClient: QueryClient, postId: number, liked: boolean) {
  queryClient.setQueryData<PostDetailResponse>(postDetailKeys.detail(postId), (data) => {
    const social = data?.activity?.social;
    if (!data?.activity || !social || social.isLiked === liked) return data;
    return { ...data, activity: { ...data.activity, social: withLike(social, liked) } };
  });
}

function adjustDetailCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1) {
  queryClient.setQueryData<PostDetailResponse>(postDetailKeys.detail(postId), (data) => {
    const social = data?.activity?.social;
    if (!data?.activity || !social) return data;
    return { ...data, activity: { ...data.activity, social: withCommentDelta(social, delta) } };
  });
}

registerPostCache({
  cancelQueries: (queryClient, postId) =>
    queryClient.cancelQueries({ queryKey: postDetailKeys.detail(postId) }),
  setLiked: setDetailLiked,
  adjustCommentCount: adjustDetailCommentCount,
  invalidatePost: (queryClient, postId) => {
    queryClient.invalidateQueries({ queryKey: postDetailKeys.detail(postId) });
  },
});
