import { router, useLocalSearchParams } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';
import { FollowsScreen } from '@/features/follows/follows-screen';
import { toFollowTab } from '@/features/follows/types';
import { isMe } from '@/shared/lib/profile-routes';
import { parseRouteId } from '@/shared/lib/route-params';
import { ErrorView } from '@/shared/ui';

/**
 * 남의 프로필 숫자로 여는 그 회원의 팔로워·팔로잉·친구 목록. `?tab=followers|followings|friends`
 * 내 id면 내 목록(X로 정리할 수 있다)을 보인다.
 */
export default function UserFollowsRoute() {
  const { userId, tab } = useLocalSearchParams<{ userId: string; tab?: string }>();
  const myUserId = useSessionStore((state) => state.userId);
  const id = parseRouteId(userId);

  if (id === null) return <ErrorView error={new Error(`invalid userId ${userId}`)} />;
  return (
    <FollowsScreen
      owner={isMe(id, myUserId) ? 'me' : id}
      initialTab={toFollowTab(tab)}
      onBack={() => router.back()}
    />
  );
}
