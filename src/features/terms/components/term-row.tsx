import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

/**
 * 약관 한 줄: 아이콘 원, 제목과 설명, "보기 >".
 * 값은 시안(360×800, docs/design/terms-mockup.png)에서 잰 값이다.
 */
const ROW_HEIGHT = 78;
/** 카드 왼쪽 끝에서 아이콘 원까지 */
const ROW_PADDING_LEFT = 28;
/** "보기 >"의 화살표 상자 오른쪽 끝에서 카드 오른쪽 끝까지 */
const ROW_PADDING_RIGHT = 8;
const CIRCLE_SIZE = 48;
/** 아이콘 원과 글자 사이 */
const TEXT_GAP = 17;
/** 화살표는 시안에서 8×14로 보인다. Material Symbols chevron_right를 28로 그리면 같은 크기다 */
const CHEVRON_SIZE = 28;

type TermRowProps = {
  title: string;
  description: string;
  icon: IconName;
  iconSize: number;
  onView: () => void;
};

export function TermRow({ title, description, icon, iconSize, onView }: TermRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <View style={[styles.circle, { backgroundColor: colors.primaryFaint }]}>
        <Icon name={icon} size={iconSize} color={colors.text} />
      </View>
      <View style={styles.texts}>
        <AppText variant="s" style={{ fontFamily: fontFamily.semiBold }}>
          {title}
        </AppText>
        <AppText variant="xs" tone="secondary" style={styles.description}>
          {description}
        </AppText>
      </View>
      <Pressable
        onPress={onView}
        accessibilityRole="button"
        accessibilityLabel={t('terms.viewLabel', { title })}
        hitSlop={{ top: 16, bottom: 16, left: 8 }}
        style={styles.view}
      >
        <AppText variant="xs" tone="secondary" style={styles.viewText}>
          {t('terms.view')}
        </AppText>
        <Icon name="chevronRight" size={CHEVRON_SIZE} color={colors.textDisabled} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: ROW_PADDING_LEFT,
    paddingRight: ROW_PADDING_RIGHT,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    marginLeft: TEXT_GAP,
    paddingVertical: 12,
  },
  description: {
    marginTop: 2,
  },
  view: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  viewText: {
    textDecorationLine: 'underline',
  },
});
