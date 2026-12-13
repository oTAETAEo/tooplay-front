import { useSessionStore } from '@/features/auth/session-store';
import { completeSignup } from '@/features/auth/token-store';
import { ProfileSetupScreen } from '@/features/profile-setup/profile-setup-screen';
import { ColorSchemeOverride } from '@/shared/theme';

export default function ProfileSetupRoute() {
  // 소셜 로그인한 신규 회원의 가입 정보(userId, signupTempToken, email)
  const signup = useSessionStore((state) => state.signup);
  // 가입 흐름은 다크용 그림이 나올 때까지 라이트로 고정한다(ADR-0005)
  return (
    <ColorSchemeOverride scheme="light">
      <ProfileSetupScreen credentials={signup} onSignupComplete={completeSignup} />
    </ColorSchemeOverride>
  );
}
