import { router, useLocalSearchParams } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';
import { ProfileScreen } from '@/features/profile/profile-screen';
import { UserProfileScreen } from '@/features/profile/user-profile-screen';
import { isMe } from '@/shared/lib/profile-routes';
import { ErrorView } from '@/shared/ui';

/** 링크 파라미터는 문자열이다. 빈 값이나 숫자가 아니면 null */
function toId(value: string | undefined) {
  const id = Number(value);
  return value && Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * 글 작성자를 눌러 탭 위에 쌓아 여는 프로필 화면(shared/lib/profile-routes의 openProfile).
 * 내 id면 내 프로필(편집 버튼), 아니면 그 회원의 프로필(팔로우 버튼)을 보인다.
 */
export default function UserProfileRoute() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const myUserId = useSessionStore((state) => state.userId);
  const id = toId(userId);
  const back = () => router.back();

  if (id === null) return <ErrorView error={new Error(`invalid userId ${userId}`)} />;
  if (isMe(id, myUserId)) return <ProfileScreen onBack={back} />;
  return <UserProfileScreen userId={id} onBack={back} />;
}
