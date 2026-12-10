import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, Screen } from '@/shared/ui';

export default function HomeScreen() {
  const { spacing } = useTheme();

  return (
    <Screen style={styles.center}>
      <View style={{ gap: spacing.sm, alignItems: 'center' }}>
        <AppText variant="title">tooplay</AppText>
        <AppText tone="secondary">src/app/index.tsx를 고쳐서 첫 화면을 만들어 보세요.</AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
