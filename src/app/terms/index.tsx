import { useSessionStore } from '@/features/auth/session-store';
import { TermsScreen } from '@/features/terms/terms-screen';
import { ColorSchemeOverride } from '@/shared/theme';

export default function TermsRoute() {
  // 소셜 로그인한 신규 회원의 가입 정보. 약관 동의를 보낼 때 쓴다
  const signup = useSessionStore((state) => state.signup);
  // 가입 흐름은 다크용 그림이 나올 때까지 라이트로 고정한다(ADR-0005)
  return (
    <ColorSchemeOverride scheme="light">
      <TermsScreen signup={signup} />
    </ColorSchemeOverride>
  );
}
