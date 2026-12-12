import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

/** 원 지름과 X 아이콘 크기. 사람 줄(person-row)의 사진, X와 같은 값 */
const CIRCLE_SIZE = 48;
const HISTORY_ICON_SIZE = 24;
const REMOVE_ICON_SIZE = 22;

type KeywordRowProps = {
  keyword: string;
  onPress: (keyword: string) => void;
  onRemove: (keyword: string) => void;
};

/** 최근 검색어 한 줄. 사람 줄과 높이를 맞추려고 같은 크기의 원 안에 기록 아이콘을 둔다 */
export function KeywordRow({ keyword, onPress, onRemove }: KeywordRowProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout } = useTheme();

  return (
    <View
      style={[
        styles.row,
        { paddingHorizontal: layout.screenMargin, paddingVertical: spacing.sm, gap: spacing.md },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={keyword}
        onPress={() => onPress(keyword)}
        style={({ pressed }) => [styles.keyword, { gap: spacing.md, opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={[styles.circle, { borderColor: colors.border }]}>
          <Icon name="history" size={HISTORY_ICON_SIZE} color={colors.text} />
        </View>
        <AppText variant="s" numberOfLines={1} style={styles.text}>
          {keyword}
        </AppText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('search.removeRecent')}
        hitSlop={12}
        onPress={() => onRemove(keyword)}
        style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
      >
        <Icon name="close" size={REMOVE_ICON_SIZE} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  keyword: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
});
