import { useLocalSearchParams } from 'expo-router';

import { isOptionField, isOptionValue } from '@/features/profile-setup/options';
import { OptionSheetScreen } from '@/features/profile-setup/option-sheet-screen';
import { ColorSchemeOverride } from '@/shared/theme';

export default function ProfileOptionSheetRoute() {
  const { option, value } = useLocalSearchParams<{ option: string; value: string }>();
  if (!isOptionField(option) || !isOptionValue(option, value)) return null;
  // 가입 흐름은 다크용 그림이 나올 때까지 라이트로 고정한다(ADR-0005)
  return (
    <ColorSchemeOverride scheme="light">
      <OptionSheetScreen option={option} value={value} returnTo="/profile-setup" />
    </ColorSchemeOverride>
  );
}
