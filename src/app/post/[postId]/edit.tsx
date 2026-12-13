import { router, useLocalSearchParams } from 'expo-router';

import { PostEditScreen } from '@/features/post-edit/post-edit-screen';
import { parseRouteId } from '@/shared/lib/route-params';

/** 글 메뉴 시트의 "수정하기"로 여는 글 수정 화면(shared/lib/post-routes의 openPostEdit) */
export default function PostEditRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const id = parseRouteId(postId);

  if (id === null) return null;
  return <PostEditScreen postId={id} onClose={() => router.back()} />;
}
