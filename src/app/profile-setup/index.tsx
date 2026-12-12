import { useSessionStore } from '@/features/auth/session-store';
import { saveSession } from '@/features/auth/token-store';
import { ProfileSetupScreen } from '@/features/profile-setup/profile-setup-screen';
import { ColorSchemeOverride } from '@/shared/theme';

export default function ProfileSetupRoute() {
  // 소셜 로그인한 신규 회원의 가입 정보(userId, signupTempToken, email)
  const signup = useSessionStore((state) => state.signup);
  // 가입을 마치면 로그인 응답과 같이 회원 id를 세션에 남긴다(댓글 삭제 메뉴 등).
  // 가입 흐름은 다크용 그림이 나올 때까지 라이트로 고정한다(ADR-0005)
  return (
    <ColorSchemeOverride scheme="light">
      <ProfileSetupScreen
        credentials={signup}
        onSignupComplete={(tokens) =>
          saveSession(signup ? { ...tokens, userId: signup.userId } : tokens)
        }
      />
    </ColorSchemeOverride>
  );
}
