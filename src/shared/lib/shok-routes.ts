import { router } from 'expo-router';
import { useCallback, useRef } from 'react';

import { OPEN_POST_LOCK_MS } from './post-routes';
import { parseRouteId } from './route-params';

/**
 * 쇽 이어 보기로 가는 길. 검색 탭의 격자에서 한 칸을 누르면 쓴다.
 * 경로 파일은 app/shok/[postId].tsx다. keyword가 있으면 그 검색 결과를 이어서 보인다.
 */

type ShokViewerTarget = { postId: number; keyword?: string };

/** 쇽 이어 보기를 여는 함수를 돌려준다. 연 뒤 OPEN_POST_LOCK_MS 동안은 다시 열지 않는다. */
export function useOpenShokViewer() {
  const lastOpenAt = useRef(-Infinity);
  return useCallback(({ postId, keyword }: ShokViewerTarget) => {
    const now = Date.now();
    if (now - lastOpenAt.current < OPEN_POST_LOCK_MS) return;
    lastOpenAt.current = now;
    router.push({
      pathname: '/shok/[postId]',
      params: keyword ? { postId: String(postId), keyword } : { postId: String(postId) },
    });
  }, []);
}

/** 이어 보기 라우트의 파라미터를 읽는다. postId가 양의 정수가 아니면 null */
export function parseShokViewerParams(params: { postId?: string; keyword?: string }) {
  const postId = parseRouteId(params.postId);
  if (postId === null) return null;
  return params.keyword ? { postId, keyword: params.keyword } : { postId };
}
