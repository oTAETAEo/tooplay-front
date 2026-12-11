import { Pressable, StyleSheet } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/** 시안: 설명 두 줄 이상일 때 줄 간격 18 */
const DESCRIPTION_LINE_HEIGHT = 18;
/** 시안: 테두리 바깥에서 글자까지 위아래 16, 왼쪽 16(고른 카드는 테두리 2, 아닌 카드는 1) */
const INSET = 16;

type OptionCardProps = {
  label: string;
  description: string | null;
  selected: boolean;
  onPress: () => void;
};

/** 바텀시트의 선택지 카드. 고르면 빨간 테두리와 옅은 배경 */
export function OptionCard({ label, description, selected, onPress }: OptionCardProps) {
  const { colors, radius } = useTheme();
  const borderWidth = selected ? 2 : 1;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityHint={description ?? undefined}
      accessibilityState={{ selected }}
      style={{
        borderRadius: radius.card,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primaryTint : colors.surface,
        borderWidth,
        // 테두리가 굵어져도 글자 자리가 움직이지 않게 안쪽 여백을 그만큼 줄인다
        padding: INSET - borderWidth,
      }}
    >
      <AppText variant="s" style={styles.label}>
        {label}
      </AppText>
      {description && (
        <AppText variant="xs" style={styles.description}>
          {description}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: fontFamily.bold,
  },
  description: {
    marginTop: 4,
    lineHeight: DESCRIPTION_LINE_HEIGHT,
  },
});
