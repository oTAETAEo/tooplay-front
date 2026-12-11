import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

import { formatCount, formatDistanceKm } from '@/shared/lib/number-format';
import type { HomePost } from '../types';

type Stat = { key: string; icon: IconName; label: string; value: string; unit: string };

/** 운동 기록 한 줄: 거리 · 획득고도 · 칼로리 · 기기. 값이 있는 것만 보인다. */
export function WorkoutStats({ post, onOpen }: { post: HomePost; onOpen: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { distanceKm, elevGainM, caloriesCal } = post.stats ?? {};
  const deviceName = post.dataSource?.deviceName;

  const stats: Stat[] = [];
  if (distanceKm != null) {
    stats.push({
      key: 'distance',
      icon: 'route',
      label: t('home.distance'),
      value: formatDistanceKm(distanceKm),
      unit: 'km',
    });
  }
  if (elevGainM != null) {
    stats.push({
      key: 'elevation',
      icon: 'landscape',
      label: t('home.elevation'),
      value: formatCount(elevGainM),
      unit: 'm',
    });
  }
  if (caloriesCal != null) {
    stats.push({
      key: 'calories',
      icon: 'localFireDepartment',
      label: t('home.calories'),
      value: formatCount(caloriesCal),
      unit: 'Cal',
    });
  }
  if (stats.length === 0 && !deviceName) return null;

  const separator = (
    <AppText variant="xs" tone="secondary">
      ·
    </AppText>
  );

  return (
    <Pressable
      testID="workout-stats"
      // accessible={false}: 안의 항목별 라벨("거리 ...")을 화면 낭독기가 그대로 읽게 둔다
      accessible={false}
      accessibilityHint={t('home.openPost')}
      onPress={onOpen}
      style={styles.row}
    >
      {stats.map((stat, i) => (
        <Fragment key={stat.key}>
          {i > 0 && separator}
          <View
            style={styles.stat}
            accessible
            accessibilityLabel={`${stat.label} ${stat.value}${stat.unit}`}
          >
            <Icon name={stat.icon} size={14} color={colors.accent} />
            <AppText variant="xs">{stat.value}</AppText>
            <AppText variant="xs" style={{ color: colors.accent }}>
              {stat.unit}
            </AppText>
          </View>
        </Fragment>
      ))}
      {deviceName ? (
        <>
          {stats.length > 0 && separator}
          <View style={styles.stat}>
            <View style={[styles.deviceDot, { backgroundColor: colors.success }]} />
            <AppText variant="xs" tone="secondary">
              {deviceName}
            </AppText>
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: layout.screenMargin,
  },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  deviceDot: { width: 6, height: 6, borderRadius: 3, marginRight: 2 },
});
