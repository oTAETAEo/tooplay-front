import { View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/shared/theme';

/** 모든 화면의 바깥 틀: 안전 영역(노치, 홈 인디케이터)과 배경색, 기본 여백을 맡는다. */
export function Screen({ style, children, ...rest }: ViewProps) {
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[{ flex: 1, padding: spacing.md }, style]} {...rest}>
        {children}
      </View>
    </SafeAreaView>
  );
}
