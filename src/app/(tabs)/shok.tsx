import { useSessionStore } from '@/features/auth/session-store';
import { ShokScreen } from '@/features/shok/shok-screen';

// 쇽 탭. 내 글에는 팔로우 버튼을 보이지 않도록 내 사용자 id를 넘긴다(기능끼리 import하지 않는다).
export default function ShokRoute() {
  const myUserId = useSessionStore((state) => state.userId);
  return <ShokScreen myUserId={myUserId} />;
}
