import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

import { api } from './client';
import { notifyPostEdited } from './post-edit-events';

/** 백엔드 `GET /api/v1/post/{postId}/processing-status`에서 쓰는 칸만 */
export type PostProcessingStatus = {
  postId: number;
  status: 'READY' | 'PROCESSING' | 'FAILED';
  /** PROCESSING일 때 다음에 물을 간격(초) */
  pollAfterSeconds: number | null;
};

/** 서버가 간격을 주지 않거나 상태를 묻다 실패했을 때 다시 묻는 간격(명세의 2초) */
const DEFAULT_POLL_SECONDS = 2;

export function getPostProcessingStatus(postId: number) {
  return api.get<PostProcessingStatus>(`/api/v1/post/${postId}/processing-status`);
}

export const postProcessingKeys = {
  all: ['postProcessing'] as const,
  status: (postId: number) => [...postProcessingKeys.all, postId] as const,
};

/*
 * 이 앱이 새 미디어를 올려 처리 중이 된 글 id. 서버에는 "처리 중인 내 글 목록" API가 없고(갤러리 v2는 처리 중인 글을 뺀다),
 * 글 하나의 상태만 물을 수 있어서 올린 화면이 여기에 넣는다(사용자 결정, 2026-12-12).
 * 서버 데이터가 아니라 이 기기가 기다리는 목록이라 Zustand가 아닌 작은 저장소로 둔다. 앱을 다시 켜면 비어 있다.
 */
let processingIds: readonly number[] = [];
const listeners = new Set<() => void>();

function setProcessingIds(next: readonly number[]) {
  processingIds = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 글이 처리 중이 되었다고 기억한다. 끝날 때까지 usePostProcessingWatcher가 상태를 묻는다 */
export function trackPostProcessing(postId: number) {
  if (!processingIds.includes(postId)) setProcessingIds([...processingIds, postId]);
}

export function untrackPostProcessing(postId: number) {
  if (processingIds.includes(postId)) setProcessingIds(processingIds.filter((id) => id !== postId));
}

/** 처리 중인 글 id(기억한 순서). 프로필 격자가 그 칸을 스켈레톤으로 그린다 */
export function usePostsInProcessing(): readonly number[] {
  return useSyncExternalStore(subscribe, () => processingIds);
}

/**
 * 처리 중인 글마다 상태를 `pollAfterSeconds` 간격으로 묻는다. 앱 루트에서 하나만 돌린다(shared/ui의 PostProcessingWatcher).
 * READY나 FAILED가 되면 목록에서 빼고 글이 바뀌었다고 알린다(목록 캐시가 다시 받는다). FAILED면 onFailed도 부른다.
 * 상태를 묻다 실패하면(네트워크 등) 목록에 남겨 두고 같은 간격으로 다시 묻는다.
 */
export function usePostProcessingWatcher(onFailed: (postId: number) => void) {
  const queryClient = useQueryClient();
  const ids = usePostsInProcessing();
  const results = useQueries({
    queries: ids.map((postId) => ({
      queryKey: postProcessingKeys.status(postId),
      queryFn: () => getPostProcessingStatus(postId),
      retry: false,
      refetchInterval: (query: { state: { data?: PostProcessingStatus } }) => {
        const data = query.state.data;
        if (data && data.status !== 'PROCESSING') return false;
        return (data?.pollAfterSeconds || DEFAULT_POLL_SECONDS) * 1000;
      },
    })),
  });

  useEffect(() => {
    ids.forEach((postId, index) => {
      const status = results[index]?.data?.status;
      if (status !== 'READY' && status !== 'FAILED') return;
      // 같은 결과로 두 번 불려도 한 번만 처리한다(목록에서 이미 뺐으면 건너뛴다)
      if (!processingIds.includes(postId)) return;
      untrackPostProcessing(postId);
      // 같은 글을 다시 고쳐 처리 중이 되면 지난 결과(READY)가 아니라 새로 묻게 지운다
      queryClient.removeQueries({ queryKey: postProcessingKeys.status(postId), exact: true });
      notifyPostEdited(postId);
      if (status === 'FAILED') onFailed(postId);
    });
  }, [ids, results, queryClient, onFailed]);
}
