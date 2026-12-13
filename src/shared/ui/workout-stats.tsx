import { Fragment } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatCount, formatDistanceKm } from '@/shared/lib/number-format';
import { useTheme } from '@/shared/theme';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

/**
 * 백엔드 PostStatsResponse. 홈 피드와 쇽 응답이 같은 모양으로 준다.
 * 기록이 없어도 객체는 오고 안의 값만 null이다(그래서 값이 모두 null이면 기록 줄에서 빠진다)
 */
export type WorkoutStatsValues = {
  distanceKm: number | null;
  elevGainM: number | null;
  caloriesCal: number | null;
};

type Stat = { key: string; icon: IconName; label: string; value: string; unit: string };

type WorkoutStatsProps = {
  stats: WorkoutStatsValues | null | undefined;
  deviceName: string | null | undefined;
  onPress: () => void;
  /** 누르면 무엇을 하는지 화면 낭독기에 알린다(예: 글 자세히 보기) */
  accessibilityHint?: string;
  /**
   * surface(기본): 홈 피드처럼 밝은 바탕 위. media: 쇽처럼 사진·영상 위라 값과 기기 이름을 흰 글자로 쓴다.
   * 아이콘과 단위는 둘 다 강조색이다
   */
  appearance?: 'surface' | 'media';
  style?: StyleProp<ViewStyle>;
};

/**
 * 운동 기록 한 줄: 거리 · 획득고도 · 칼로리 · 기기. 값이 있는 것만 보이고, 하나도 없으면 그리지 않는다.
 * 홈 피드 글과 쇽(쇽 탭, 검색에서 연 이어 보기)이 같이 쓴다.
 */
export function WorkoutStats({
  stats,
  deviceName,
  onPress,
  accessibilityHint,
  appearance = 'surface',
  style,
}: WorkoutStatsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { distanceKm, elevGainM, caloriesCal } = stats ?? {};
  // 미디어 위에서는 테마와 상관없이 흰 글자. 밝은 바탕에서는 AppText의 기본 색(본문, 보조)을 쓴다
  const valueColor = appearance === 'media' ? { color: colors.mediaText } : undefined;

  const items: Stat[] = [];
  if (distanceKm != null) {
    items.push({
      key: 'distance',
      icon: 'route',
      label: t('common.workoutStats.distance'),
      value: formatDistanceKm(distanceKm),
      unit: 'km',
    });
  }
  if (elevGainM != null) {
    items.push({
      key: 'elevation',
      icon: 'landscape',
      label: t('common.workoutStats.elevation'),
      value: formatCount(elevGainM),
      unit: 'm',
    });
  }
  if (caloriesCal != null) {
    items.push({
      key: 'calories',
      icon: 'localFireDepartment',
      label: t('common.workoutStats.calories'),
      value: formatCount(caloriesCal),
      unit: 'Cal',
    });
  }
  if (items.length === 0 && !deviceName) return null;

  const separator = (
    <AppText variant="xs" tone="secondary" style={valueColor}>
      ·
    </AppText>
  );

  return (
    <Pressable
      testID="workout-stats"
      // accessible={false}: 안의 항목별 라벨("거리 ...")을 화면 낭독기가 그대로 읽게 둔다
      accessible={false}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={[styles.row, style]}
    >
      {items.map((stat, i) => (
        <Fragment key={stat.key}>
          {i > 0 && separator}
          <View
            style={styles.stat}
            accessible
            accessibilityLabel={t('common.workoutStats.item', {
              label: stat.label,
              value: stat.value,
              unit: stat.unit,
            })}
          >
            <Icon name={stat.icon} size={14} color={colors.accent} />
            <AppText variant="xs" style={valueColor}>
              {stat.value}
            </AppText>
            <AppText variant="xs" style={{ color: colors.accent }}>
              {stat.unit}
            </AppText>
          </View>
        </Fragment>
      ))}
      {deviceName ? (
        <>
          {items.length > 0 && separator}
          <View style={styles.stat}>
            <View style={[styles.deviceDot, { backgroundColor: colors.success }]} />
            <AppText variant="xs" tone="secondary" style={valueColor}>
              {deviceName}
            </AppText>
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  deviceDot: { width: 6, height: 6, borderRadius: 3, marginRight: 2 },
});
