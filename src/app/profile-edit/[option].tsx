import { useLocalSearchParams } from 'expo-router';

import { isOptionField, isOptionValue } from '@/features/profile-setup/options';
import { OptionSheetScreen } from '@/features/profile-setup/option-sheet-screen';

export default function ProfileEditOptionSheetRoute() {
  const { option, value } = useLocalSearchParams<{ option: string; value: string }>();
  if (!isOptionField(option) || !isOptionValue(option, value)) return null;
  return <OptionSheetScreen option={option} value={value} returnTo="/profile-edit" />;
}
