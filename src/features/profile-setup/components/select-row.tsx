import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

/** 시안: 줄 높이 50, 오른쪽 값 버튼 높이 30(시안의 테두리 알약은 테두리 없이 글자와 화살표만 둔다) */
const ROW_HEIGHT = 50;
const PILL_HEIGHT = 30;

type SelectRowProps = {
  label: string;
  value: string;
  onPress: () => void;
};

/** 설정 카드 안의 한 줄: 왼쪽 이름, 오른쪽 지금 값(누르면 선택 시트) */
export function SelectRow({ label, value, onPress }: SelectRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <AppText variant="s" style={styles.label} numberOfLines={1}>
        {label}
      </AppText>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('common.labelValue', { label, value })}
        hitSlop={8}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        <AppText variant="s" style={styles.value}>
          {value}
        </AppText>
        <Icon name="keyboardArrowDown" size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    flexShrink: 1,
    marginRight: 8,
  },
  pill: {
    height: PILL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
  },
  value: {
    fontFamily: fontFamily.bold,
  },
  pressed: {
    opacity: 0.6,
  },
});
