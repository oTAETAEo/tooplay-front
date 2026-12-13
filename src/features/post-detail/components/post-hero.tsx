import { memo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { getMapboxConfig, type MapboxConfig } from '@/shared/lib/mapbox';
import { radius, useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

import { photoOffset, toggleTop } from '../media-sheet-layout';
import type { DetailMedia, PostDetail } from '../types';
import { PhotoPager } from './photo-pager';
import { RouteMap } from './route-map';

/** 시안의 사진 바꾸기 버튼 한 변(pt). 시트 윗변에서 띄우는 거리는 media-sheet-layout.ts의 toggleTop */
const TOGGLE_SIZE = 40;
const TOGGLE_MARGIN = 12;

/** 맨 위 영역에 그릴 것(지도나 사진)이 있는지. 지도는 토큰과 경로가 둘 다 있어야 한다 */
export function hasHero(post: PostDetail, config: MapboxConfig | null): boolean {
  return Boolean((config && post.map?.encoded_polyline) || post.images.length > 0);
}

type PostHeroProps = {
  map: PostDetail['map'];
  images: DetailMedia[];
  /** 화면 가로(pt) */
  width: number;
  /** 사진 칸 세로(pt, 가로 × 1.25). 사진은 이 크기 그대로 시트를 따라 오르내린다 */
  heroHeight: number;
  /** 화면 세로(pt). 지도는 처음부터 이 크기로 기록 시트 뒤까지 깔린다 */
  containerHeight: number;
  /** 기록 시트 윗변의 화면 기준 y. 시트를 끄는 동안 매 프레임 바뀐다 */
  sheetTop: SharedValue<number>;
  /** 시트가 멈춘 높이. 지도는 그 위 공간에 경로를 맞춘다(RouteMap bottomInset) */
  mapBottomInset: number;
  /** 글 상세가 보이고 이 영역이 화면에 있을 때 true. 사진 넘겨보기의 동영상을 재생한다 */
  videoActive?: boolean;
};

/**
 * 글 상세 기록 시트 뒤에 깔린 지도·사진. 시트 윗변 바로 위 오른쪽 버튼으로 둘을 바꾼다.
 * 지도는 화면 전체에 깔고, 사진은 4:5 칸을 시트 위 공간의 가운데로 옮긴다(media-sheet-layout.ts).
 * 화면이 다시 그려질 때(좋아요 등) 지도를 다시 그리지 않게, props가 같으면 다시 그리지 않는다.
 */
export const PostHero = memo(function PostHero({
  map,
  images,
  width,
  heroHeight,
  containerHeight,
  sheetTop,
  mapBottomInset,
  videoActive = false,
}: PostHeroProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [showPhotos, setShowPhotos] = useState(false);
  const config = getMapboxConfig();
  const photosStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: photoOffset(sheetTop.value, heroHeight) }],
  }));
  const toggleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: toggleTop(sheetTop.value) }],
  }));

  const hasMap = Boolean(config && map?.encoded_polyline);
  const hasPhotos = images.length > 0;
  if (!hasMap && !hasPhotos) return null;

  // 지도가 없으면 사진, 사진이 없으면 지도, 둘 다 있으면 지도부터 보인다
  const photosVisible = hasPhotos && (!hasMap || showPhotos);
  const canToggle = hasMap && hasPhotos;

  return (
    // 사진 칸 위아래로 남는 곳은 화면 바탕색이다
    <View style={{ width, height: containerHeight, backgroundColor: colors.surface }}>
      {/* 지도와 사진은 둘 다 그려 두고 보이는 쪽만 바꾼다. 바꿀 때마다 새로 만들면 지도는 타일을, 사진은 그림을
          다시 읽는 동안 칸이 하얗게 비어 깜빡인다. 가린 쪽은 손가락과 스크린 리더가 닿지 않게 한다 */}
      {hasPhotos && (
        <HeroLayer visible={photosVisible}>
          <Animated.View testID="hero-photos" style={[{ width, height: heroHeight }, photosStyle]}>
            <PhotoPager
              images={images}
              width={width}
              height={heroHeight}
              active={videoActive && photosVisible}
            />
          </Animated.View>
        </HeroLayer>
      )}
      {hasMap && config && map && (
        <HeroLayer visible={!photosVisible}>
          <RouteMap
            map={map}
            width={width}
            height={containerHeight}
            config={config}
            bottomInset={mapBottomInset}
          />
        </HeroLayer>
      )}
      {canToggle && (
        <Animated.View
          testID="hero-toggle"
          pointerEvents="box-none"
          style={[styles.toggleWrap, toggleStyle]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(photosVisible ? 'postDetail.showMap' : 'postDetail.showPhotos')}
            onPress={() => setShowPhotos((prev) => !prev)}
            style={[styles.toggle, { backgroundColor: colors.accent }]}
            hitSlop={4}
          >
            <Icon
              name={photosVisible ? 'map' : 'photoLibrary'}
              size={24}
              color={colors.onPrimary}
            />
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
});

/** 맨 위 영역에 겹쳐 둔 지도나 사진 한 겹. 가리면 투명하게 두고 누르기와 스크린 리더를 막는다 */
function HeroLayer({ visible, children }: { visible: boolean; children: ReactNode }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, !visible && styles.hidden]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  toggleWrap: { position: 'absolute', top: 0, right: TOGGLE_MARGIN },
  toggle: {
    width: TOGGLE_SIZE,
    height: TOGGLE_SIZE,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
