import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { getFeedMap, setFeedLiked } from '@/features/home/queries';
import { PostDetailScreen } from '@/features/post-detail/post-detail-screen';
import { ErrorView } from '@/shared/ui';

/** 링크 파라미터는 문자열이다. 빈 값이나 숫자가 아니면 null */
function toId(value: string | undefined) {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : null;
}

export default function PostDetailRoute() {
  // comments=1이면 글 상세가 다 들어온 뒤 댓글 시트를 띄운다(댓글 알림, shared/lib/post-routes의 useOpenPost)
  const { postId, comments } = useLocalSearchParams<{ postId: string; comments?: string }>();
  const queryClient = useQueryClient();
  const id = toId(postId);

  if (id === null) return <ErrorView error={new Error(`invalid postId ${postId}`)} />;
  // 피드와 상세는 응답 모양이 달라 지도 필드 이름을 맞춰 넘긴다
  const feedMap = getFeedMap(queryClient, id);
  const fallbackMap = feedMap?.encodedPolyline
    ? { encoded_polyline: feedMap.encodedPolyline, start: feedMap.start, end: feedMap.end }
    : null;
  return (
    <PostDetailScreen
      postId={id}
      // 글 상세는 홈 기능을 모른다. 피드의 좋아요 표시는 여기서 이어 준다
      onLikedChange={(postId, liked) => setFeedLiked(queryClient, postId, liked)}
      fallbackMap={fallbackMap}
      openComments={comments === '1'}
      onBack={() => router.back()}
    />
  );
}
