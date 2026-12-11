import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/**
 * 약관 보기 시트의 회색 정보 상자: 정책명, 시행일.
 * 값은 시안(360×800)에서 잰 값이다. 줄 높이 44, 이름 칸 폭 67, 왼쪽 여백 29, 구분선은 좌우 16 안쪽.
 */
const ROW_HEIGHT = 44;
const LABEL_WIDTH = 67;
const PADDING_LEFT = 29;
const DIVIDER_INSET = 16;

type TermInfoBoxProps = {
  title: string;
  /** 본문에 시행일이 없으면 그 줄을 그리지 않는다 */
  effectiveDate: string | null;
  style?: StyleProp<ViewStyle>;
};

export function TermInfoBox({ title, effectiveDate, style }: TermInfoBoxProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();

  return (
    <View style={[{ backgroundColor: colors.surfaceSubtle, borderRadius: radius.lg }, style]}>
      <InfoRow label={t('terms.policyName')} value={title} />
      {effectiveDate && (
        <>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <InfoRow label={t('terms.effectiveDate')} value={effectiveDate} />
        </>
      )}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="s" tone="secondary" style={styles.label}>
        {label}
      </AppText>
      <AppText variant="s" style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: PADDING_LEFT,
    paddingRight: DIVIDER_INSET,
  },
  label: {
    width: LABEL_WIDTH,
  },
  value: {
    flex: 1,
    fontFamily: fontFamily.semiBold,
  },
  divider: {
    height: 1,
    marginHorizontal: DIVIDER_INSET,
  },
});
