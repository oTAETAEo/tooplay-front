import Mapbox, { Camera, LineLayer, MapView, MarkerView, ShapeSource } from '@rnmapbox/maps';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { MapboxConfig } from '@/shared/lib/mapbox';
import { decodePolyline, type LatLng } from '@/shared/lib/polyline';
import { radius, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import type { PostDetail } from '../types';

/** 경로와 지도 가장자리 사이 여백(pt). 피드의 정적 지도와 같다 */
const MAP_PADDING = 48;
/** 시안의 출발·도착 원 지름(약 34px ÷ 2.78) */
const DOT_SIZE = 12;
/** 경로선 굵기(pt) */
const LINE_WIDTH = 4;

// 토큰은 앱이 도는 동안 한 번만 넣으면 된다
let tokenSet = false;
function ensureAccessToken(token: string) {
  if (tokenSet) return;
  void Mapbox.setAccessToken(token);
  tokenSet = true;
}

/** Mapbox는 [경도, 위도] 순서다 */
const toPosition = ({ lat, lng }: LatLng): [number, number] => [lng, lat];

type RouteMapProps = {
  map: NonNullable<PostDetail['map']>;
  /** 정사각형 한 변(pt) */
  size: number;
  config: MapboxConfig;
};

/** 움직이는 경로 지도. 확대와 이동은 되고 회전과 기울이기는 막는다. */
export function RouteMap({ map, size, config }: RouteMapProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  ensureAccessToken(config.token);

  const points = decodePolyline(map.encoded_polyline ?? '');
  const ends = [map.start, map.end].filter((p): p is LatLng => p !== null);
  const fitPoints = points.length > 0 ? points : ends;
  const lats = fitPoints.map((p) => p.lat);
  const lngs = fitPoints.map((p) => p.lng);

  const markers = (
    [
      ['start', map.start],
      ['finish', map.end],
    ] as const
  ).flatMap(([kind, point]) => (point ? [{ kind, point }] : []));

  return (
    <View
      accessibilityLabel={t('postDetail.routeMap')}
      style={{ width: size, height: size, backgroundColor: colors.surfaceSubtle }}
    >
      <MapView
        style={StyleSheet.absoluteFill}
        styleURL={`mapbox://styles/${config.style}`}
        rotateEnabled={false}
        pitchEnabled={false}
      >
        {fitPoints.length > 0 && (
          <Camera
            defaultSettings={{
              bounds: {
                ne: [Math.max(...lngs), Math.max(...lats)],
                sw: [Math.min(...lngs), Math.min(...lats)],
                paddingTop: MAP_PADDING,
                paddingRight: MAP_PADDING,
                paddingBottom: MAP_PADDING,
                paddingLeft: MAP_PADDING,
              },
            }}
          />
        )}
        {points.length > 1 && (
          <ShapeSource
            id="route"
            shape={{
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: points.map(toPosition) },
            }}
          >
            <LineLayer
              id="route-line"
              style={{
                lineColor: colors.accent,
                lineWidth: LINE_WIDTH,
                lineJoin: 'round',
                lineCap: 'round',
              }}
            />
          </ShapeSource>
        )}
        {markers.map(({ kind, point }) => (
          <MarkerView key={kind} id={kind} coordinate={toPosition(point)} allowOverlap>
            <View style={styles.marker} pointerEvents="none">
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: kind === 'start' ? colors.success : colors.accent,
                    borderColor: colors.surface,
                  },
                ]}
              />
              <View
                style={[
                  styles.label,
                  { backgroundColor: colors.surface, shadowColor: colors.shadow },
                ]}
              >
                <AppText
                  variant="xs"
                  style={{ color: kind === 'start' ? colors.text : colors.accent }}
                >
                  {t(kind === 'start' ? 'postDetail.mapStart' : 'postDetail.mapFinish')}
                </AppText>
              </View>
            </View>
          </MarkerView>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  marker: { alignItems: 'center', gap: 2 },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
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
