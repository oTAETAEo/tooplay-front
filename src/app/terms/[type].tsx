import { useLocalSearchParams } from 'expo-router';

import { TermSheetScreen } from '@/features/terms/term-sheet-screen';
import { ColorSchemeOverride } from '@/shared/theme';

export default function TermSheetRoute() {
  const { type } = useLocalSearchParams<{ type: string }>();
  // 가입 흐름은 다크용 그림이 나올 때까지 라이트로 고정한다(ADR-0005)
  return (
    <ColorSchemeOverride scheme="light">
      <TermSheetScreen type={type} />
    </ColorSchemeOverride>
  );
}
