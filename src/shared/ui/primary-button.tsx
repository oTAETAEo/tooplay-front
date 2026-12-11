import { Pressable, StyleSheet } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';

import { AppText } from './app-text';

/** 주황 알약 모양 주요 버튼. 시안(약관 동의 "모두 동의하고 시작하기", 약관 보기 "확인") 기준 높이 52 */
export const PRIMARY_BUTTON_HEIGHT = 52;

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
};

export function PrimaryButton({ label, onPress }: PrimaryButtonProps) {
  const { colors, radius } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.accent, borderRadius: radius.full },
        pressed && styles.pressed,
      ]}
    >
      <AppText variant="m" style={[styles.label, { color: colors.onPrimary }]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: PRIMARY_BUTTON_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: fontFamily.bold,
  },
  pressed: {
    opacity: 0.8,
  },
});
