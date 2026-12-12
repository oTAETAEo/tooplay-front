import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';

import { useSessionStore } from '@/features/auth/session-store';
import { PostMenuSheetScreen } from '@/features/post-menu/post-menu-sheet-screen';
import { openPostEdit } from '@/shared/lib/post-routes';
import { isMe, parseUserId } from '@/shared/lib/profile-routes';

/** 글의 ⋮ 버튼으로 여는 메뉴 시트(shared/lib/post-routes의 openPostMenu). 내 글인지는 여기서 정한다 */
export default function PostMenuRoute() {
  const { postId, authorId } = useLocalSearchParams<{ postId: string; authorId?: string }>();
  const myUserId = useSessionStore((state) => state.userId);
  const id = parseUserId(postId);
  // "수정하기"는 시트가 내려간 다음에 수정 화면을 연다(시트 라우트를 닫고 쌓는다)
  const editAfterClose = useRef(false);

  if (id === null) return null;
  return (
    <PostMenuSheetScreen
      postId={id}
      isMine={isMe(parseUserId(authorId), myUserId)}
      onEdit={() => {
        editAfterClose.current = true;
      }}
      onClose={() => {
        router.back();
        if (editAfterClose.current) openPostEdit(id);
      }}
    />
  );
}
