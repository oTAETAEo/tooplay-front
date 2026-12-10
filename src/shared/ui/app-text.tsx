import { Text, type TextProps } from 'react-native';

import { useTheme, type TypographyVariant } from '@/shared/theme';

type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  tone?: 'primary' | 'secondary';
};

/** 테마의 글자 스타일과 색을 적용한 Text. 화면에서는 RN Text 대신 이것을 쓴다. */
export function AppText({ variant = 'body', tone = 'primary', style, ...rest }: AppTextProps) {
  const { colors, typography } = useTheme();
  const color = tone === 'secondary' ? colors.textSecondary : colors.text;

  return <Text style={[typography[variant], { color }, style]} {...rest} />;
}
