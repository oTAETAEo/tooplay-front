import { StyleSheet, View, type ViewProps } from 'react-native';
import { useTranslation } from 'react-i18next';

import { radius, useTheme } from '@/shared/theme';

import { AppText } from './app-text';

/** 시안의 출발·도착 원 지름(약 34px ÷ 2.78). 피드 정적 지도와 글 상세 지도가 같은 값을 쓴다 */
export const ROUTE_MARKER_DOT_SIZE = 12;

export type RouteMarkerKind = 'start' | 'finish';

type RouteMarkerProps = ViewProps & { kind: RouteMarkerKind };

/** 경로 지도의 출발(초록)·도착(주황) 원. 위치는 쓰는 쪽이 style로 정한다. */
export function RouteMarkerDot({ kind, style, ...rest }: RouteMarkerProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.dot,
        {
          backgroundColor: kind === 'start' ? colors.success : colors.accent,
          borderColor: colors.surface,
        },
        style,
      ]}
      {...rest}
    />
  );
}

/** 원 옆의 START, FINISH 꼬리표. 위치와 보이기는 쓰는 쪽이 style로 정한다. */
export function RouteMarkerLabel({ kind, style, ...rest }: RouteMarkerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View
      style={[styles.label, { backgroundColor: colors.surface, shadowColor: colors.shadow }, style]}
      {...rest}
    >
      <AppText variant="xs" style={{ color: kind === 'start' ? colors.text : colors.accent }}>
        {t(kind === 'start' ? 'common.mapStart' : 'common.mapFinish')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    width: ROUTE_MARKER_DOT_SIZE,
    height: ROUTE_MARKER_DOT_SIZE,
    borderRadius: ROUTE_MARKER_DOT_SIZE / 2,
    borderWidth: 2,
  },
  label: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
});
