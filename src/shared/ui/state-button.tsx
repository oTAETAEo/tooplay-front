import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './app-text';

type StateButtonProps = { label: string; onPress: () => void };

/** 에러, 빈 화면 안의 보조 버튼(다시 시도, 글쓰기 등). 시안이 나오면 공용 Button으로 바꾼다. */
export function StateButton({ label, onPress }: StateButtonProps) {
  const { colors, radius, spacing } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          borderColor: colors.borderStrong,
          borderRadius: radius.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          marginTop: spacing.md,
        },
        pressed && styles.pressed,
      ]}
    >
      <AppText variant="s">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderWidth: 1 },
  pressed: { opacity: 0.6 },
});
