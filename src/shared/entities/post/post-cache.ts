import type { QueryClient } from '@tanstack/react-query';

import { subscribeFollowChanges } from '@/shared/api/follow';
import { createEmitter } from '@/shared/lib/emitter';

/** 피드 캐시에 있는 글의 경로 지도. 상세 API에 경로가 없는 옛 글의 폴백으로 쓴다 */
export type PostMapSnapshot = {
  encodedPolyline: string;
  start: { lat: number; lng: number } | null;
  end: { lat: number; lng: number } | null;
};

/**
 * 게시글을 담는 각 화면 캐시(홈, 쇽, 글 상세, 프로필 격자, 쇽 격자)가 등록하는 동기화 규칙(ADR-0016).
 * 쿼리 키와 응답 모양은 각 기능이 알고, 도메인 변경은 이 어댑터들을 한꺼번에 거쳐 모든 캐시를 맞춘다.
 */
export type PostCacheAdapter = {
  /** 낙관적 업데이트가 늦게 온 응답에 덮이지 않게 진행 중인 글 조회를 멈춘다 */
  cancelQueries?: (queryClient: QueryClient, postId: number) => Promise<void>;
  /** 글 하나의 좋아요 상태와 수를 바꾼다 */
  setLiked?: (queryClient: QueryClient, postId: number, liked: boolean) => void;
  /** 글 하나의 댓글 수를 더하거나(1) 뺀다(-1) */
  adjustCommentCount?: (queryClient: QueryClient, postId: number, delta: 1 | -1) => void;
  /** 아카이브하거나 지운 글을 캐시에서 뺀다 */
  removePost?: (queryClient: QueryClient, postId: number) => void;
  /** 고친 글을 다시 받도록 캐시를 무효화한다 */
  invalidatePost?: (queryClient: QueryClient, postId: number) => void;
  /** 작성자 팔로우 상태를 글 캐시에 반영한다 */
  setAuthorFollowing?: (queryClient: QueryClient, userId: number, following: boolean) => void;
  /** 캐시에 이미 받아 둔 글의 경로 지도가 있으면 돌려준다 */
  getMap?: (queryClient: QueryClient, postId: number) => PostMapSnapshot | null;
};

const adapters = new Set<PostCacheAdapter>();
const removals = createEmitter<[postId: number]>();
const edits = createEmitter<[postId: number]>();

/**
 * 게시글 캐시 어댑터를 등록한다. 각 기능의 `queries.ts`에서 한 번 부른다.
 * 돌려준 함수를 부르면 등록을 해제한다(테스트용).
 */
export function registerPostCache(adapter: PostCacheAdapter): () => void {
  adapters.add(adapter);
  return () => {
    adapters.delete(adapter);
  };
}

/** 글이 아카이브되거나 삭제될 때마다 부른다(열려 있는 글 상세를 닫는 화면 훅이 듣는다) */
export const subscribePostRemovals = removals.subscribe;

/** 글 삭제 알림만 보낸다(화면 이동 훅 테스트용). 캐시까지 함께 지우려면 `syncPostRemoved`를 쓴다 */
export const notifyPostRemoved = removals.emit;

/** 글 수정 저장(새 미디어가 있으면 처리 완료) 때마다 부른다 */
export const subscribePostEdits = edits.subscribe;

/** 글 수정 알림만 보낸다. 캐시 무효화까지 함께 하려면 `syncPostEdited`를 쓴다 */
export const notifyPostEdited = edits.emit;

/** 등록된 모든 게시글 캐시에서 진행 중인 조회를 멈춘다 */
export async function cancelPostQueries(queryClient: QueryClient, postId: number): Promise<void> {
  await Promise.all(
    Array.from(adapters, (adapter) => adapter.cancelQueries?.(queryClient, postId)),
  );
}

/** 등록된 모든 게시글 캐시에서 그 글의 좋아요 상태와 수를 맞춘다 */
export function syncPostLiked(queryClient: QueryClient, postId: number, liked: boolean): void {
  adapters.forEach((adapter) => adapter.setLiked?.(queryClient, postId, liked));
}

/** 등록된 모든 게시글 캐시에서 그 글의 댓글 수를 더하거나 뺀다 */
export function syncPostCommentCount(
  queryClient: QueryClient,
  postId: number,
  delta: 1 | -1,
): void {
  adapters.forEach((adapter) => adapter.adjustCommentCount?.(queryClient, postId, delta));
}

/** 등록된 모든 게시글 캐시에서 지운 글을 빼고, 열려 있는 화면에도 삭제를 알린다 */
export function syncPostRemoved(queryClient: QueryClient, postId: number): void {
  adapters.forEach((adapter) => adapter.removePost?.(queryClient, postId));
  removals.emit(postId);
}

/** 등록된 모든 게시글 캐시에서 고친 글을 무효화하고, 수정 알림을 보낸다 */
export function syncPostEdited(queryClient: QueryClient, postId: number): void {
  adapters.forEach((adapter) => adapter.invalidatePost?.(queryClient, postId));
  edits.emit(postId);
}

/** 등록된 모든 게시글 캐시에서 그 작성자의 팔로우 상태를 맞춘다 */
export function syncPostAuthorFollowing(
  queryClient: QueryClient,
  userId: number,
  following: boolean,
): void {
  adapters.forEach((adapter) => adapter.setAuthorFollowing?.(queryClient, userId, following));
}

/** 등록된 캐시들 중 그 글의 경로 지도를 들고 있는 곳이 있으면 찾아 돌려준다 */
export function findCachedPostMap(
  queryClient: QueryClient,
  postId: number,
): PostMapSnapshot | null {
  for (const adapter of adapters) {
    const map = adapter.getMap?.(queryClient, postId);
    if (map) return map;
  }
  return null;
}

/**
 * `QueryClient` 밖의 API 함수(`followUser`, `unfollowUser`)가 보내는 도메인 알림을 게시글 캐시들에 잇는다.
 * 앱 시작 때 루트 레이아웃(`app/_layout.tsx`)에서 한 번 부른다.
 */
export function connectPostCacheEvents(queryClient: QueryClient): () => void {
  return subscribeFollowChanges((userId, following) => {
    syncPostAuthorFollowing(queryClient, userId, following);
  });
}
