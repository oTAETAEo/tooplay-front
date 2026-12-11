import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { MapboxConfig } from '@/shared/lib/mapbox';
import { decodePolyline, type LatLng } from '@/shared/lib/polyline';
import { radius, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import {
  buildStaticMapUrl,
  fitViewport,
  placeMarkerLabel,
  projectToImage,
  separateMarkerLabels,
} from '../map-image';
import type { HomePost } from '../types';

/** 경로와 이미지 가장자리 사이 여백(pt) */
export const MAP_PADDING = 48;
/** 시안의 출발·도착 원 지름(약 34px ÷ 2.78) */
const DOT_SIZE = 12;
/** 꼬리표와 이미지 가장자리 사이 최소 여백(pt) */
const LABEL_EDGE_MARGIN = 4;
/** 출발·도착 꼬리표가 겹칠 때 둘 사이에 두는 간격(pt) */
const LABEL_SPACING = 4;

type MarkerKind = 'start' | 'finish';
type LabelSize = { width: number; height: number };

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
  // 꼬리표 크기는 글자(언어)에 따라 달라서 그려진 뒤에 잰다
  const [labelSizes, setLabelSizes] = useState<Partial<Record<MarkerKind, LabelSize>>>({});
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

  const markers = (
    [
      ['start', map.start],
      ['finish', map.end],
    ] as const
  ).flatMap(([kind, point]) => {
    if (!point) return [];
    const { x, y } = projectToImage(point, viewport, imageSize);
    const labelSize = labelSizes[kind];
    const left = labelSize
      ? placeMarkerLabel({
          x,
          labelWidth: labelSize.width,
          mapWidth: size,
          // START는 원의 왼쪽, FINISH는 오른쪽에 꼬리표를 붙인다(시안). 자리가 없으면 반대쪽에 붙인다
          side: kind === 'start' ? 'left' : 'right',
          gap: DOT_SIZE,
          margin: LABEL_EDGE_MARGIN,
        })
      : 0;
    return [{ kind, x, y, labelSize, left, labelCenterY: y }];
  });

  // 출발점과 도착점이 가까우면(왕복 경로) 두 꼬리표가 겹치지 않게 위아래로 벌린다
  const [first, second] = markers;
  if (first?.labelSize && second?.labelSize) {
    [first.labelCenterY, second.labelCenterY] = separateMarkerLabels(
      { left: first.left, centerY: first.y, ...first.labelSize },
      { left: second.left, centerY: second.y, ...second.labelSize },
      { spacing: LABEL_SPACING, mapHeight: size, margin: LABEL_EDGE_MARGIN },
    );
  }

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
      {markers.map(({ kind, x, y, labelSize, left, labelCenterY }) => (
        <View key={kind} pointerEvents="none">
          <View
            testID={`map-${kind}-dot`}
            style={[
              styles.dot,
              {
                left: x,
                top: y,
                backgroundColor: kind === 'start' ? colors.success : colors.accent,
                borderColor: colors.surface,
              },
            ]}
          />
          <View
            testID={`map-${kind}-label`}
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              setLabelSizes((prev) => {
                const known = prev[kind];
                return known?.width === width && known.height === height
                  ? prev
                  : { ...prev, [kind]: { width, height } };
              });
            }}
            style={[
              styles.label,
              {
                left,
                top: labelCenterY - (labelSize?.height ?? 0) / 2,
                // 크기를 재기 전에는 엉뚱한 자리에 보이지 않게 숨긴다
                opacity: labelSize ? 1 : 0,
                backgroundColor: colors.surface,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <AppText variant="xs" style={{ color: kind === 'start' ? colors.text : colors.accent }}>
              {t(kind === 'start' ? 'home.mapStart' : 'home.mapFinish')}
            </AppText>
          </View>
        </View>
      ))}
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
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
});
