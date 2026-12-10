import { Image, Pressable, StyleSheet, Text } from 'react-native';

import { fontFamily } from '@/shared/theme';

/**
 * 소셜 로그인 버튼. 값은 Figma 시안 기준:
 * 328×56(가로는 화면 좌우 16 여백), 모서리 15, 아이콘은 왼쪽 31에서 세로 가운데,
 * 문구는 Pretendard Medium 16, 자간 -2%, 가운데 정렬(아이콘 몫만큼 오른쪽으로 18 밀림).
 */

const PROVIDERS = {
  google: {
    label: 'Google 로 계속하기',
    icon: require('@/assets/images/login/google-logo.png'),
    iconSize: { width: 26, height: 26 },
    backgroundColor: '#FFFFFF',
    color: '#000000',
  },
  apple: {
    label: 'Apple 로 계속하기',
    icon: require('@/assets/images/login/apple-logo.png'),
    iconSize: { width: 25, height: 28 },
    backgroundColor: '#222222',
    color: '#FFFFFF',
  },
} as const;

export type SocialProvider = keyof typeof PROVIDERS;

const BUTTON_HEIGHT = 56;

type SocialLoginButtonProps = {
  provider: SocialProvider;
  onPress: () => void;
};

export function SocialLoginButton({ provider, onPress }: SocialLoginButtonProps) {
  const { label, icon, iconSize, backgroundColor, color } = PROVIDERS[provider];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor }, pressed && styles.pressed]}
    >
      <Image
        source={icon}
        style={[styles.icon, iconSize, { top: (BUTTON_HEIGHT - iconSize.height) / 2 }]}
        accessible={false}
      />
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: BUTTON_HEIGHT,
    borderRadius: 15,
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
    fontFamily: fontFamily.medium,
    fontSize: 16,
    lineHeight: 19,
    letterSpacing: -0.32,
    textAlign: 'center',
  },
});
