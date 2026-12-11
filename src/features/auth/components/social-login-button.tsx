import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text } from 'react-native';

import { radius, socialBrandColors, typography } from '@/shared/theme';

/**
 * 소셜 로그인 버튼. 값은 Figma 시안 기준:
 * 328×56(가로는 화면 좌우 16 여백), 모서리 15, 아이콘은 왼쪽 31에서 세로 가운데,
 * 문구는 Pretendard Medium 16, 자간 -2%, 가운데 정렬(아이콘 몫만큼 오른쪽으로 18 밀림).
 */

const PROVIDERS = {
  google: {
    labelKey: 'auth.continueWithGoogle',
    icon: require('@/assets/images/login/google-logo.png'),
    iconSize: { width: 26, height: 26 },
    colors: socialBrandColors.google,
  },
  apple: {
    labelKey: 'auth.continueWithApple',
    icon: require('@/assets/images/login/apple-logo.png'),
    iconSize: { width: 25, height: 28 },
    colors: socialBrandColors.apple,
  },
} as const;

export type SocialProvider = keyof typeof PROVIDERS;

const BUTTON_HEIGHT = 56;

type SocialLoginButtonProps = {
  provider: SocialProvider;
  onPress: () => void;
  /** 로그인 중에는 다시 누를 수 없다 */
  disabled?: boolean;
};

export function SocialLoginButton({ provider, onPress, disabled = false }: SocialLoginButtonProps) {
  const { t } = useTranslation();
  const { labelKey, icon, iconSize, colors } = PROVIDERS[provider];
  const label = t(labelKey);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.background },
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Image
        source={icon}
        style={[styles.icon, iconSize, { top: (BUTTON_HEIGHT - iconSize.height) / 2 }]}
        accessible={false}
      />
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: BUTTON_HEIGHT,
    borderRadius: radius.button,
    justifyContent: 'center',
    paddingLeft: 18,
  },
  pressed: {
    opacity: 0.85,
  },
  icon: {
    position: 'absolute',
    left: 31,
  },
  label: {
    ...typography.m,
    textAlign: 'center',
  },
});
