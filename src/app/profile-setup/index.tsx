import { useSessionStore } from '@/features/auth/session-store';
import { saveSession } from '@/features/auth/token-store';
import { ProfileSetupScreen } from '@/features/profile-setup/profile-setup-screen';

export default function ProfileSetupRoute() {
  // 소셜 로그인한 신규 회원의 가입 정보(userId, signupTempToken, email)
  const signup = useSessionStore((state) => state.signup);
  return <ProfileSetupScreen credentials={signup} onSignupComplete={saveSession} />;
}
