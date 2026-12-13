import Mapbox, { Camera, LineLayer, MapView, MarkerView, ShapeSource } from '@rnmapbox/maps';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mapStyleFor, type MapboxConfig } from '@/shared/lib/mapbox';
import { decodePolyline, type LatLng } from '@/shared/lib/polyline';
import { useTheme } from '@/shared/theme';
import { ROUTE_MARKER_DOT_SIZE as DOT_SIZE, RouteMarkerDot, RouteMarkerLabel } from '@/shared/ui';

import { fitZoom } from '../route-camera';
import { routeMarkers } from '../route-markers';
import type { PostDetail } from '../types';

/** 경로와 지도 가장자리 사이 여백(pt). 피드의 정적 지도와 같다 */
const MAP_PADDING = 48;
/** 점이 하나이거나 아주 짧은 경로를 처음 보여 줄 때의 확대 한도. 피드 정적 지도의 MAX_ZOOM과 같다. 손으로는 더 확대할 수 있다 */
const MAX_FIT_ZOOM = 16;
/** 시트가 멈춰 경로를 다시 맞출 때 카메라가 움직이는 시간(ms) */
const REFIT_DURATION = 300;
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
  /**
   * 지도 아래를 덮은 높이(pt, 글 상세의 기록 시트). 경로는 그 위 공간에 맞춘다.
   * 바뀌면 사람이 옮겨 둔 지도도 경로에 다시 맞춘다
   */
  bottomInset?: number;
  /**
   * 시트가 멈춘 높이처럼, 바뀔 때마다 지도를 경로에 다시 맞출 값. bottomInset이 그대로여도
   * (중간 ↔ 위) 사람이 옮겨 둔 지도를 경로로 되돌린다
   */
  refitKey?: number;
};

/** 움직이는 경로 지도. 확대와 이동은 되고 회전과 기울이기는 막는다. */
export function RouteMap({ map, width, height, config, bottomInset = 0, refitKey }: RouteMapProps) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  ensureAccessToken(config.token);
  const styleId = mapStyleFor(config, scheme);

  const markers = useMemo(() => {
    const decoded = decodePolyline(map.encoded_polyline ?? '');
    return { points: decoded, list: routeMarkers(map.start, map.end, decoded) };
  }, [map.encoded_polyline, map.start, map.end]);
  const { points } = markers;

  // 카메라 값은 맞출 값이 바뀔 때만 새로 만든다. 다른 이유로 다시 그려질 때 새 객체를 넘기면
  // 지도가 손으로 옮긴 자리에서 처음 위치로 튈 수 있다
  const camera = useMemo(() => {
    const ends = [map.start, map.end].filter((p): p is LatLng => p !== null);
    const fitPoints = points.length > 0 ? points : ends;
    if (fitPoints.length === 0) return null;
    const lats = fitPoints.map((p) => p.lat);
    const lngs = fitPoints.map((p) => p.lng);
    // 지도가 상태 표시줄 밑까지 올라가니 위 여백은 그 아래에서부터 둔다.
    // 여백 48이 뒤로 가기 버튼(위 8 + 지름 40)을 덮어서 경로 끝이 버튼에 가리지 않는다.
    // 아래는 시트가 덮은 높이 위에서부터 둔다
    const padding = {
      paddingTop: insets.top + MAP_PADDING,
      paddingRight: MAP_PADDING,
      paddingBottom: bottomInset + MAP_PADDING,
      paddingLeft: MAP_PADDING,
    };
    const ne: [number, number] = [Math.max(...lngs), Math.max(...lats)];
    const sw: [number, number] = [Math.min(...lngs), Math.min(...lats)];
    const tooClose =
      fitZoom(fitPoints, width, height, {
        top: padding.paddingTop,
        right: padding.paddingRight,
        bottom: padding.paddingBottom,
        left: padding.paddingLeft,
      }) > MAX_FIT_ZOOM;
    return tooClose
      ? {
          centerCoordinate: [(ne[0] + sw[0]) / 2, (ne[1] + sw[1]) / 2] as [number, number],
          zoomLevel: MAX_FIT_ZOOM,
          padding,
        }
      : { bounds: { ne, sw, ...padding } };
  }, [points, map.start, map.end, width, height, insets.top, bottomInset]);
  // 처음은 바로 맞추고, 그 뒤 시트가 멈춰 다시 맞출 때는 부드럽게 옮긴다
  const [firstCamera] = useState(camera);
  const animationDuration = camera === firstCamera ? 0 : REFIT_DURATION;

  // 맞출 값이 바뀌면 Camera props가 다시 맞춘다. 값이 그대로면 네이티브 카메라가 움직이지 않으니,
  // refitKey만 바뀌었을 때(시트가 중간 ↔ 위) 옮겨 둔 지도를 직접 경로로 되돌린다
  const cameraRef = useRef<ComponentRef<typeof Camera>>(null);
  const lastFit = useRef({ refitKey, camera });
  useEffect(() => {
    const last = lastFit.current;
    lastFit.current = { refitKey, camera };
    if (refitKey === last.refitKey || camera !== last.camera || camera === null) return;
    cameraRef.current?.setCamera({ ...camera, animationDuration: REFIT_DURATION });
  }, [refitKey, camera]);

  return (
    <View
      accessibilityLabel={t('postDetail.routeMap')}
      style={{ width, height, backgroundColor: colors.surfaceSubtle }}
    >
      <MapView
        style={StyleSheet.absoluteFill}
        styleURL={`mapbox://styles/${styleId}`}
        rotateEnabled={false}
        pitchEnabled={false}
        // 축척 막대는 왼쪽 위에 그려져 뒤로 가기 버튼과 겹친다. 로고와 저작권 표시는 끄지 않는다
        scaleBarEnabled={false}
      >
        {camera && <Camera ref={cameraRef} {...camera} animationDuration={animationDuration} />}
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
        {markers.list.map(({ kind, point, side, shift }) => {
          // 원 양옆에 같은 꼬리표를 두고 한쪽만 보이게 한다. 그래야 원이 표시의 가운데, 곧 좌표 위에 온다
          const label = (visible: boolean) => (
            <RouteMarkerLabel
              kind={kind}
              testID={visible ? `map-${kind}-label` : undefined}
              accessibilityElementsHidden={!visible}
              importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
              style={{ opacity: visible ? 1 : 0, transform: [{ translateY: SHIFT_Y[shift] }] }}
            />
          );
          // 라이트·다크가 바뀌어 스타일을 새로 불러오면 iOS(@rnmapbox/maps 10.3)는 MarkerView를 지도에서 뗐다가
          // 같은 뷰를 다시 붙이는데, 그렇게 다시 붙인 표시는 지도에 그려지지 않는다. 스타일마다 새 MarkerView를 붙인다
          return (
            <MarkerView
              key={`${kind}-${styleId}`}
              id={kind}
              coordinate={toPosition(point)}
              allowOverlap
            >
              <View testID={`map-${kind}-marker`} style={styles.marker} pointerEvents="none">
                {label(side === 'left')}
                <RouteMarkerDot kind={kind} testID={`map-${kind}-dot`} />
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
});
