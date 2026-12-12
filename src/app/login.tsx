import { LoginScreen } from '@/features/auth/login-screen';
import { ColorSchemeOverride } from '@/shared/theme';

export default function LoginRoute() {
  // 가입 흐름은 다크용 그림이 나올 때까지 라이트로 고정한다(ADR-0005)
  return (
    <ColorSchemeOverride scheme="light">
      <LoginScreen />
    </ColorSchemeOverride>
  );
}
