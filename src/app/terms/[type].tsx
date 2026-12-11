import { useLocalSearchParams } from 'expo-router';

import { TermSheetScreen } from '@/features/terms/term-sheet-screen';

export default function TermSheetRoute() {
  const { type } = useLocalSearchParams<{ type: string }>();
  return <TermSheetScreen type={type} />;
}
