import { Pressable, StyleSheet } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';

import { AppText } from './app-text';

/** 주황 알약 모양 주요 버튼. 시안(약관 동의 "모두 동의하고 시작하기", 약관 보기 "확인") 기준 높이 52 */
export const PRIMARY_BUTTON_HEIGHT = 52;

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  /** 요청을 보내는 중처럼 누를 수 없을 때. 흐리게 보이고 눌리지 않는다 */
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, disabled = false }: PrimaryButtonProps) {
  const { colors, radius } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.accent, borderRadius: radius.full },
        (pressed || disabled) && styles.pressed,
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
