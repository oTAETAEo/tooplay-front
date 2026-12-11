import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { radius, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import {
  buildStaticMapUrl,
  decodePolyline,
  fitViewport,
  projectToImage,
  type LatLng,
  type MapboxConfig,
} from '../map-image';
import type { HomePost } from '../types';

/** 경로와 이미지 가장자리 사이 여백(pt). START/FINISH 꼬리표가 잘리지 않을 만큼 둔다 */
export const MAP_PADDING = 48;
/** 시안의 출발·도착 원 지름(약 34px ÷ 2.78) */
const DOT_SIZE = 12;

type RouteMapImageProps = {
  map: NonNullable<HomePost['map']>;
  /** 정사각형 한 변(pt) */
  size: number;
  config: MapboxConfig;
};

/** Mapbox 정적 지도 위에 출발·도착 표시를 겹친다(ADR-0007). */
export function RouteMapImage({ map, size, config }: RouteMapImageProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const imageSize = { width: size, height: size };

  const points = decodePolyline(map.encodedPolyline ?? '');
  const ends = [map.start, map.end].filter((p): p is LatLng => p !== null);
  const viewport = fitViewport(points.length > 0 ? points : ends, imageSize, MAP_PADDING);
  const uri = buildStaticMapUrl({
    config,
    encodedPolyline: map.encodedPolyline ?? '',
    viewport,
    size: imageSize,
    strokeColor: colors.accent,
  });

  const marker = (point: LatLng, kind: 'start' | 'finish') => {
    const { x, y } = projectToImage(point, viewport, imageSize);
    const color = kind === 'start' ? colors.success : colors.accent;
    return (
      <View key={kind} pointerEvents="none">
        <View
          testID={`map-${kind}-dot`}
          style={[
            styles.dot,
            { left: x, top: y, backgroundColor: color, borderColor: colors.surface },
          ]}
        />
        <View
          style={[
            styles.label,
            { top: y, backgroundColor: colors.surface, shadowColor: colors.shadow },
            // START는 원의 왼쪽, FINISH는 오른쪽에 꼬리표를 붙인다(시안)
            kind === 'start' ? { right: size - x + DOT_SIZE } : { left: x + DOT_SIZE },
          ]}
        >
          <AppText variant="xs" style={{ color: kind === 'start' ? colors.text : colors.accent }}>
            {t(kind === 'start' ? 'home.mapStart' : 'home.mapFinish')}
          </AppText>
        </View>
      </View>
    );
  };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('home.routeMap')}
      style={{ width: size, height: size, backgroundColor: colors.surfaceSubtle }}
    >
      <Image
        testID="route-map-image"
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={150}
      />
      {map.start && marker(map.start, 'start')}
      {map.end && marker(map.end, 'finish')}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    borderWidth: 2,
    transform: [{ translateX: -DOT_SIZE / 2 }, { translateY: -DOT_SIZE / 2 }],
  },
  label: {
    position: 'absolute',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.sm,
    transform: [{ translateY: -10 }],
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
});
