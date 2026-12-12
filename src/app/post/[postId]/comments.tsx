import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';
import { CommentsSheetScreen } from '@/features/comments/comments-sheet-screen';
import { adjustCommentCount } from '@/features/home/queries';
import { adjustDetailCommentCount } from '@/features/post-detail/queries';
import { adjustShokCommentCount } from '@/features/shok/queries';
import { ErrorView } from '@/shared/ui';

/** 링크 파라미터는 문자열이다. 빈 값이나 숫자가 아니면 null */
function toId(value: string | undefined) {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : null;
}

export default function PostCommentsRoute() {
  const { postId, authorId, authorName, overMedia } = useLocalSearchParams<{
    postId: string;
    authorId?: string;
    authorName?: string;
    /** 쇽에서 열면 '1'(shared/lib/post-routes의 openPostComments) */
    overMedia?: string;
  }>();
  const queryClient = useQueryClient();
  const myUserId = useSessionStore((state) => state.userId);
  const id = toId(postId);

  if (id === null) return <ErrorView error={new Error(`invalid postId ${postId}`)} />;
  return (
    <>
      {/* 시트 화면이 맨 위라 상태 표시줄 색을 이 화면이 정한다. 쇽에서 열면 위로 어두운 영상이 보이니 흰 글자로 둔다 */}
      {overMedia === '1' ? <Stack.Screen options={{ statusBarStyle: 'light' }} /> : null}
      <CommentsSheetScreen
        postId={id}
        postAuthorId={toId(authorId)}
        postAuthorName={authorName || null}
        myUserId={myUserId}
        overMedia={overMedia === '1'}
        // 댓글 시트는 홈, 글 상세, 쇽 기능을 모른다. 세 화면의 댓글 수는 여기서 이어 준다
        onCommentCountChange={(delta) => {
          adjustCommentCount(queryClient, id, delta);
          adjustDetailCommentCount(queryClient, id, delta);
          adjustShokCommentCount(queryClient, id, delta);
        }}
        onClose={() => router.back()}
      />
    </>
  );
}
