import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { findTermItem } from './term-items';
import { isTermType } from './types';

type TermSheetScreenProps = {
  /** 링크 파라미터 그대로. 약관 종류가 아니면(잘못된 링크) 아무것도 그리지 않는다 */
  type: string | undefined;
};

/**
 * 약관 보기 바텀시트(app/_layout에서 formSheet로 띄운다).
 * TODO: 약관 페이지 디자인이 나오면 본문을 채운다(GET /api/v1/terms의 content).
 */
export function TermSheetScreen({ type }: TermSheetScreenProps) {
  const { t } = useTranslation();
  const { colors, layout, spacing } = useTheme();
  const item = isTermType(type) ? findTermItem(type) : undefined;

  if (!item) return null;

  return (
    <ScrollView
      style={{ backgroundColor: colors.surface }}
      contentContainerStyle={[
        styles.content,
        { padding: layout.screenMargin, paddingTop: spacing.lg, gap: spacing.md },
      ]}
    >
      <AppText variant="l" accessibilityRole="header">
        {t(`terms.${item.textKey}.title`)}
      </AppText>
      <AppText variant="s" tone="secondary">
        {t('terms.contentPreparing')}
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
});
