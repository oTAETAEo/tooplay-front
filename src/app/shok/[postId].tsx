import { router, useLocalSearchParams } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';
import { ShokViewerScreen } from '@/features/shok/shok-viewer-screen';
import { parseShokViewerParams } from '@/shared/lib/shok-routes';
import { ErrorView } from '@/shared/ui';

/**
 * 검색 탭 격자에서 한 칸을 눌러 탭 위에 쌓아 여는 쇽 이어 보기(shared/lib/shok-routes의 useOpenShokViewer).
 * keyword가 있으면 그 검색 결과, 없으면 둘러보기 목록을 이어서 보인다. 쇽 탭 경로(/shok)와는 다른 경로다.
 */
export default function ShokViewerRoute() {
  const params = useLocalSearchParams<{ postId: string; keyword?: string }>();
  const myUserId = useSessionStore((state) => state.userId);
  const target = parseShokViewerParams(params);

  if (target === null) return <ErrorView error={new Error(`invalid postId ${params.postId}`)} />;
  return (
    <ShokViewerScreen
      postId={target.postId}
      keyword={target.keyword}
      myUserId={myUserId}
      onBack={() => router.back()}
    />
  );
}
