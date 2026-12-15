import { router, Stack, useLocalSearchParams } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';
import { CommentsSheetScreen } from '@/features/comments/comments-sheet-screen';
import { parseRouteId } from '@/shared/lib/route-params';
import { ErrorView } from '@/shared/ui';

export default function PostCommentsRoute() {
  const { postId, authorId, authorName, overMedia } = useLocalSearchParams<{
    postId: string;
    authorId?: string;
    authorName?: string;
    /** 쇽에서 열면 '1'(shared/lib/post-routes의 openPostComments) */
    overMedia?: string;
  }>();
  const myUserId = useSessionStore((state) => state.userId);
  const id = parseRouteId(postId);

  if (id === null) return <ErrorView error={new Error(`invalid postId ${postId}`)} />;
  return (
    <>
      {/* 시트 화면이 맨 위라 상태 표시줄 색을 이 화면이 정한다. 쇽에서 열면 위로 어두운 영상이 보이니 흰 글자로 둔다 */}
      {overMedia === '1' ? <Stack.Screen options={{ statusBarStyle: 'light' }} /> : null}
      <CommentsSheetScreen
        postId={id}
        postAuthorId={parseRouteId(authorId)}
        postAuthorName={authorName || null}
        myUserId={myUserId}
        overMedia={overMedia === '1'}
        onClose={() => router.back()}
      />
    </>
  );
}
