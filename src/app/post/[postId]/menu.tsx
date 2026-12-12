import { router, useLocalSearchParams } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';
import { PostMenuSheetScreen } from '@/features/post-menu/post-menu-sheet-screen';
import { isMe, parseUserId } from '@/shared/lib/profile-routes';

/** 글의 ⋮ 버튼으로 여는 메뉴 시트(shared/lib/post-routes의 openPostMenu). 내 글인지는 여기서 정한다 */
export default function PostMenuRoute() {
  const { postId, authorId } = useLocalSearchParams<{ postId: string; authorId?: string }>();
  const myUserId = useSessionStore((state) => state.userId);
  const id = parseUserId(postId);

  if (id === null) return null;
  return (
    <PostMenuSheetScreen
      postId={id}
      isMine={isMe(parseUserId(authorId), myUserId)}
      onClose={() => router.back()}
    />
  );
}
