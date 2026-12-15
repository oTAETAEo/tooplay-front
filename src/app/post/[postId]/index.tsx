import { router, useLocalSearchParams } from 'expo-router';

import { PostDetailScreen } from '@/features/post-detail/post-detail-screen';
import { parseRouteId } from '@/shared/lib/route-params';
import { ErrorView } from '@/shared/ui';

export default function PostDetailRoute() {
  // comments=1이면 글 상세가 다 들어온 뒤 댓글 시트를 띄운다(댓글 알림, shared/lib/post-routes의 useOpenPost)
  const { postId, comments } = useLocalSearchParams<{ postId: string; comments?: string }>();
  const id = parseRouteId(postId);

  if (id === null) return <ErrorView error={new Error(`invalid postId ${postId}`)} />;
  return (
    <PostDetailScreen postId={id} openComments={comments === '1'} onBack={() => router.back()} />
  );
}
