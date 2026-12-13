import { router } from 'expo-router';
import { useCallback, useRef } from 'react';

/**
 * 글 화면으로 가는 길. 홈 피드, 쇽, 글 상세가 같은 경로와 파라미터로 열도록 한 곳에 둔다.
 * 경로 파일은 app/post/[postId]/index.tsx(글 상세), app/post/[postId]/comments.tsx(댓글 시트),
 * app/post/[postId]/menu.tsx(더 보기 메뉴 시트)다.
 */

/** 글을 한 번 연 뒤 다시 열기를 받지 않는 시간(ms). 연타로 같은 화면이 여러 장 쌓이지 않게 한다 */
export const OPEN_POST_LOCK_MS = 1000;

/**
 * 글 상세를 여는 함수를 돌려준다. 연 뒤 OPEN_POST_LOCK_MS 동안은 다시 눌러도 열지 않는다.
 * `comments`면 글 상세가 다 들어온 뒤 그 위에 댓글 시트를 띄운다(댓글 알림).
 */
export function useOpenPost() {
  const lastOpenAt = useRef(-Infinity);
  return useCallback((postId: number, { comments = false }: { comments?: boolean } = {}) => {
    const now = Date.now();
    if (now - lastOpenAt.current < OPEN_POST_LOCK_MS) return;
    lastOpenAt.current = now;
    router.push({
      pathname: '/post/[postId]',
      params: { postId: String(postId), ...(comments ? { comments: '1' } : {}) },
    });
  }, []);
}

type CommentsTarget = {
  postId: number;
  /** 글 작성자. 시트가 내 글인지(삭제 권한) 판단하고 머리에 이름을 보인다 */
  authorId?: number | null;
  authorName?: string | null;
  /**
   * 화면을 꽉 채운 미디어(쇽) 위에서 여는지. 그러면 시트 뒤를 어둡게 하지 않고, 미디어가 시트 위 공간에 맞게 줄어든다
   * (shared/lib/media-sheet)
   */
  overMedia?: boolean;
};

/** 댓글 바텀시트를 연다. */
export function openPostComments({ postId, authorId, authorName, overMedia }: CommentsTarget) {
  router.push({
    pathname: '/post/[postId]/comments',
    params: {
      postId: String(postId),
      authorId: String(authorId ?? ''),
      authorName: authorName ?? '',
      ...(overMedia ? { overMedia: '1' } : {}),
    },
  });
}

/**
 * ⋮ 버튼의 메뉴 시트를 연다. 라우트 파일이 작성자 id와 내 id를 비교해 내 글 메뉴(수정·아카이브·영구 삭제)나
 * 남의 글 메뉴(신고)를 보인다.
 */
export function openPostMenu({ postId, authorId }: { postId: number; authorId?: number | null }) {
  router.push({
    pathname: '/post/[postId]/menu',
    params: { postId: String(postId), authorId: String(authorId ?? '') },
  });
}

/** 내 글 수정 화면을 연다(글 메뉴 시트의 "수정하기") */
export function openPostEdit(postId: number) {
  router.push({ pathname: '/post/[postId]/edit', params: { postId: String(postId) } });
}
