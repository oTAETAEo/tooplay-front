import { useSessionStore } from '@/features/auth/session-store';
import { saveSession } from '@/features/auth/token-store';
import { ProfileSetupScreen } from '@/features/profile-setup/profile-setup-screen';

export default function ProfileSetupRoute() {
  // 소셜 로그인한 신규 회원의 가입 정보(userId, signupTempToken, email)
  const signup = useSessionStore((state) => state.signup);
  // 가입을 마치면 로그인 응답과 같이 회원 id를 세션에 남긴다(댓글 삭제 메뉴 등)
  return (
    <ProfileSetupScreen
      credentials={signup}
      onSignupComplete={(tokens) =>
        saveSession(signup ? { ...tokens, userId: signup.userId } : tokens)
      }
    />
  );
}
