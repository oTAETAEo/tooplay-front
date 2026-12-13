import { createEmitter } from '@/shared/lib/emitter';

const removals = createEmitter<[postId: number]>();

/**
 * 글을 아카이브하거나 지울 때마다 부른다. 돌려준 함수를 부르면 그만 듣는다.
 * 글을 들고 있는 캐시(홈 피드, 쇽, 프로필 격자, 쇽 격자)가 그 글을 빼는 데 쓴다.
 * 메뉴 시트(features/post-menu)는 다른 기능의 캐시를 import하지 못해서 이 알림으로 잇는다(app/_layout.tsx).
 */
export const subscribePostRemovals = removals.subscribe;

/** 글이 목록에서 빠졌다고(아카이브 또는 삭제) 알린다 */
export const notifyPostRemoved = removals.emit;
