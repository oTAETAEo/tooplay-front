type PostEditListener = (postId: number) => void;
const editListeners = new Set<PostEditListener>();

/**
 * 글을 고쳐 저장이 끝날 때마다 부른다(새 미디어가 있으면 처리가 끝난 뒤). 돌려준 함수를 부르면 그만 듣는다.
 * 글을 들고 있는 캐시(홈 피드, 쇽, 글 상세, 프로필 격자, 쇽 격자)가 다시 받는 데 쓴다.
 * 수정 화면(features/post-edit)은 다른 기능의 캐시를 import하지 못해서 이 알림으로 잇는다(app/_layout.tsx).
 */
export function subscribePostEdits(listener: PostEditListener): () => void {
  editListeners.add(listener);
  return () => {
    editListeners.delete(listener);
  };
}

/** 글 내용이 바뀌었다고 알린다 */
export function notifyPostEdited(postId: number) {
  editListeners.forEach((listener) => listener(postId));
}
