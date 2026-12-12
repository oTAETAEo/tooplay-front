import { router, useLocalSearchParams } from 'expo-router';

import { PostEditScreen } from '@/features/post-edit/post-edit-screen';
import { parseUserId } from '@/shared/lib/profile-routes';

/** 글 메뉴 시트의 "수정하기"로 여는 글 수정 화면(shared/lib/post-routes의 openPostEdit) */
export default function PostEditRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const id = parseUserId(postId);

  if (id === null) return null;
  return <PostEditScreen postId={id} onClose={() => router.back()} />;
}
