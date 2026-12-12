import { useSessionStore } from '@/features/auth/session-store';
import { HomeScreen } from '@/features/home/home-screen';

// 홈 탭. 앱의 첫 경로("/")이고 로그인 상태에서만 열린다(_layout의 Stack.Protected).
export default function IndexRoute() {
  const myUserId = useSessionStore((state) => state.userId);
  return <HomeScreen myUserId={myUserId} />;
}
