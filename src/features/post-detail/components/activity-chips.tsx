import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout, radius, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import type { PostDetail } from '../types';

type ActivityChipsProps = { type: PostDetail['type']; deviceName: string | null };

/** 종목 칩과 기기 칩. 둘 다 없으면 그리지 않는다. */
export function ActivityChips({ type, deviceName }: ActivityChipsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (!type && !deviceName) return null;

  const chip = [styles.chip, { borderColor: colors.border, backgroundColor: colors.surface }];

  return (
    <View style={styles.row}>
      {type ? (
        <View style={chip}>
          <Icon
            name={type === 'Cycling' ? 'directionsBike' : 'directionsRun'}
            size={18}
            color={colors.accent}
          />
          <AppText variant="s">{t(`postDetail.type.${type}`)}</AppText>
        </View>
      ) : null}
      {deviceName ? (
        <View style={chip}>
          <Icon name="devices" size={18} color={colors.text} />
          <AppText variant="s" numberOfLines={1}>
            {deviceName}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: layout.screenMargin,
    gap: layout.gutter,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
