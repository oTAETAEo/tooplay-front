import Mapbox, { Camera, LineLayer, MapView, MarkerView, ShapeSource } from '@rnmapbox/maps';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MapboxConfig } from '@/shared/lib/mapbox';
import { decodePolyline, type LatLng } from '@/shared/lib/polyline';
import { radius, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { fitZoom } from '../route-camera';
import { routeMarkers } from '../route-markers';
import type { PostDetail } from '../types';

/** 경로와 지도 가장자리 사이 여백(pt). 피드의 정적 지도와 같다 */
const MAP_PADDING = 48;
/** 점이 하나이거나 아주 짧은 경로를 처음 보여 줄 때의 확대 한도. 피드 정적 지도의 MAX_ZOOM과 같다. 손으로는 더 확대할 수 있다 */
const MAX_FIT_ZOOM = 16;
/** 시안의 출발·도착 원 지름(약 34px ÷ 2.78) */
const DOT_SIZE = 12;
/** 경로선 굵기(pt) */
const LINE_WIDTH = 4;
/** 원 가장자리와 꼬리표 사이(pt). 피드처럼 원 중심에서 꼬리표까지 DOT_SIZE */
const LABEL_GAP = DOT_SIZE / 2;
/** 출발·도착이 겹칠 때 꼬리표를 위아래로 옮기는 거리(pt). 꼬리표 높이(글자 12 + 위아래 여백 4)의 반쯤 */
const LABEL_SHIFT = 11;
const SHIFT_Y = { none: 0, up: -LABEL_SHIFT, down: LABEL_SHIFT } as const;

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
  /** 지도 가로(pt) */
  width: number;
  /** 지도 세로(pt) */
  height: number;
  config: MapboxConfig;
  /** 지도에 손가락이 닿고(true) 모두 떨어질 때(false) 부른다. 화면은 그동안 스크롤을 멈춘다 */
  onTouchingChange?: (touching: boolean) => void;
};

/** 움직이는 경로 지도. 확대와 이동은 되고 회전과 기울이기는 막는다. */
export function RouteMap({ map, width, height, config, onTouchingChange }: RouteMapProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  ensureAccessToken(config.token);

  const points = decodePolyline(map.encoded_polyline ?? '');
  const ends = [map.start, map.end].filter((p): p is LatLng => p !== null);
  const fitPoints = points.length > 0 ? points : ends;
  const lats = fitPoints.map((p) => p.lat);
  const lngs = fitPoints.map((p) => p.lng);

  const markers = routeMarkers(map.start, map.end, points);

  // 지도가 상태 표시줄 밑까지 올라가니 위 여백은 그 아래에서부터 둔다.
  // 여백 48이 뒤로 가기 버튼(위 8 + 지름 40)을 덮어서 경로 끝이 버튼에 가리지 않는다
  const padding = {
    paddingTop: insets.top + MAP_PADDING,
    paddingRight: MAP_PADDING,
    paddingBottom: MAP_PADDING,
    paddingLeft: MAP_PADDING,
  };
  const ne: [number, number] = [Math.max(...lngs), Math.max(...lats)];
  const sw: [number, number] = [Math.min(...lngs), Math.min(...lats)];
  const tooClose =
    fitZoom(fitPoints, width, height, {
      top: padding.paddingTop,
      right: MAP_PADDING,
      bottom: MAP_PADDING,
      left: MAP_PADDING,
    }) > MAX_FIT_ZOOM;
  const camera = tooClose
    ? {
        centerCoordinate: [(ne[0] + sw[0]) / 2, (ne[1] + sw[1]) / 2] as [number, number],
        zoomLevel: MAX_FIT_ZOOM,
        padding,
      }
    : { bounds: { ne, sw, ...padding } };

  // 손가락이 남아 있는 동안은 닿아 있다. 두 손가락 중 하나만 떼도 아직 확대 중이다
  const reportTouches = (event: GestureResponderEvent) =>
    onTouchingChange?.(event.nativeEvent.touches.length > 0);

  return (
    <View
      accessibilityLabel={t('postDetail.routeMap')}
      style={{ width, height, backgroundColor: colors.surfaceSubtle }}
      onTouchStart={() => onTouchingChange?.(true)}
      onTouchEnd={reportTouches}
      onTouchCancel={reportTouches}
    >
      <MapView
        style={StyleSheet.absoluteFill}
        styleURL={`mapbox://styles/${config.style}`}
        rotateEnabled={false}
        pitchEnabled={false}
        // 축척 막대는 왼쪽 위에 그려져 뒤로 가기 버튼과 겹친다. 로고와 저작권 표시는 끄지 않는다
        scaleBarEnabled={false}
        // 손을 뗀 신호를 놓쳐도 지도가 멈추면 화면 스크롤을 되살린다(손가락이 남아 있어도 이미 시작한 손짓에는 끼지 않는다)
        onMapIdle={() => onTouchingChange?.(false)}
      >
        {fitPoints.length > 0 && <Camera defaultSettings={camera} />}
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
        {markers.map(({ kind, point, side, shift }) => {
          // 원 양옆에 같은 꼬리표를 두고 한쪽만 보이게 한다. 그래야 원이 표시의 가운데, 곧 좌표 위에 온다
          const label = (visible: boolean) => (
            <View
              testID={visible ? `map-${kind}-label` : undefined}
              accessibilityElementsHidden={!visible}
              importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
              style={[
                styles.label,
                {
                  opacity: visible ? 1 : 0,
                  transform: [{ translateY: SHIFT_Y[shift] }],
                  backgroundColor: colors.surface,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <AppText
                variant="xs"
                style={{ color: kind === 'start' ? colors.text : colors.accent }}
              >
                {t(kind === 'start' ? 'postDetail.mapStart' : 'postDetail.mapFinish')}
              </AppText>
            </View>
          );
          return (
            <MarkerView key={kind} id={kind} coordinate={toPosition(point)} allowOverlap>
              <View testID={`map-${kind}-marker`} style={styles.marker} pointerEvents="none">
                {label(side === 'left')}
                <View
                  testID={`map-${kind}-dot`}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: kind === 'start' ? colors.success : colors.accent,
                      borderColor: colors.surface,
                    },
                  ]}
                />
                {label(side === 'right')}
              </View>
            </MarkerView>
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  marker: { flexDirection: 'row', alignItems: 'center', gap: LABEL_GAP },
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
