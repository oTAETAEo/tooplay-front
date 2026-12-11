import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout, radius, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { formatStatValue } from '../format';
import type { StatItem } from '../types';

const KNOWN_STAT_KEYS = [
  'distance',
  'elev_gain',
  'moving_time',
  'avg_speed',
  'max_speed',
  'avg_power',
  'max_power',
  'ftp',
  'calories',
  'avg_cadence',
  'avg_heart_rate',
  'max_heart_rate',
  'avg_pace',
  'max_pace',
  'steps',
] as const;
type KnownStatKey = (typeof KNOWN_STAT_KEYS)[number];

function isKnownStatKey(key: string): key is KnownStatKey {
  return (KNOWN_STAT_KEYS as readonly string[]).includes(key);
}

/** 기록 카드 2열. 이름은 문구 파일에 있으면 그것을, 없으면 서버가 준 이름을 쓴다. */
export function StatGrid({ stats }: { stats: StatItem[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.grid}>
      {stats.map((stat) => {
        const { value, unit } = formatStatValue(stat);
        const label = isKnownStatKey(stat.key) ? t(`postDetail.stat.${stat.key}`) : stat.label;
        return (
          <View
            key={stat.key}
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <AppText variant="xs" tone="secondary">
              {label}
            </AppText>
            <View style={styles.valueRow}>
              <AppText variant="l">{value}</AppText>
              {unit ? (
                <AppText variant="xs" tone="secondary">
                  {unit}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: layout.screenMargin,
    gap: layout.gutter,
  },
  card: {
    // 두 칸이 한 줄에 열 간격을 두고 들어가게 한다
    flexBasis: '48%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
});
