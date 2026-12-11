import { useSessionStore } from '@/features/auth/session-store';
import { TermsScreen } from '@/features/terms/terms-screen';

export default function TermsRoute() {
  // 소셜 로그인한 신규 회원의 가입 정보. 약관 동의를 보낼 때 쓴다
  const signup = useSessionStore((state) => state.signup);
  return <TermsScreen signup={signup} />;
}
