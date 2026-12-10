import { Redirect } from 'expo-router';

import { useSessionStore } from '@/features/auth/session-store';

// 앱의 첫 경로. 세션 복구가 끝난 뒤에만 그려진다(_layout).
export default function Index() {
  const signedIn = useSessionStore((state) => state.status === 'signedIn');
  return <Redirect href={signedIn ? '/home' : '/login'} />;
}
