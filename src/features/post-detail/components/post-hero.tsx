import { memo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { getMapboxConfig, type MapboxConfig } from '@/shared/lib/mapbox';
import { radius, useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

import { isSwipeUp, photoOffset, SWIPE_UP_BAND_HEIGHT, toggleTop } from '../media-sheet-layout';
import type { DetailMedia, PostDetail } from '../types';
import { PhotoPager } from './photo-pager';
import { RouteMap } from './route-map';

/** 시안의 사진 바꾸기 버튼 한 변(pt). 시트 윗변에서 띄우는 거리는 media-sheet-layout.ts의 toggleTop */
const TOGGLE_SIZE = 40;
const TOGGLE_MARGIN = 12;
/** 위로 이만큼 움직이면 쓸어 올리기로 본다. 옆으로 먼저 이만큼 움직이면 사진 넘기기라 포기한다(pt) */
const SWIPE_START = 12;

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
  /** 시트가 멈춘 단계(아래·중간·위). 바뀌면 사람이 옮겨 둔 지도를 경로로 되돌린다 */
  sheetIndex?: number;
  /** 글 상세가 보이고 이 영역이 화면에 있을 때 true. 사진 넘겨보기의 동영상을 재생한다 */
  videoActive?: boolean;
  /**
   * 시트가 아래 상태일 때만 넘긴다. 사진은 어디서든, 지도는 손잡이 바로 위 띠에서 위로 쓸면 부른다
   * (지도는 끌어 옮겨야 하니 지도 전체로 받지 않는다)
   */
  onSwipeUp?: () => void;
};

/** 위로 쓸어 올리기. 아래로 움직이거나 옆으로 먼저 움직이면(사진 넘기기) 시작하지 않는다 */
function swipeUpGesture(testId: string, onSwipeUp: (() => void) | undefined, enabled: boolean) {
  return Gesture.Pan()
    .runOnJS(true)
    .withTestId(testId)
    .enabled(enabled && onSwipeUp != null)
    .activeOffsetY(-SWIPE_START)
    .failOffsetX([-SWIPE_START, SWIPE_START])
    .onEnd((event) => {
      if (isSwipeUp(event.translationY, event.velocityY)) onSwipeUp?.();
    });
}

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
  sheetIndex,
  videoActive = false,
  onSwipeUp,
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
  const photoSwipe = swipeUpGesture('hero-photo-swipe-up', onSwipeUp, photosVisible);
  const mapSwipe = swipeUpGesture('hero-map-swipe-up', onSwipeUp, !photosVisible);
  const showSwipeBand = onSwipeUp != null && hasMap && !photosVisible;

  return (
    // 사진 칸 위아래로 남는 곳은 화면 바탕(background)색이다. 기록 시트는 떠 있는 면(surfaceElevated)이라
    // 아래 상태에서 둘이 구분된다
    <View
      testID="post-hero"
      style={{ width, height: containerHeight, backgroundColor: colors.background }}
    >
      {/* 지도와 사진은 둘 다 그려 두고 보이는 쪽만 바꾼다. 바꿀 때마다 새로 만들면 지도는 타일을, 사진은 그림을
          다시 읽는 동안 칸이 하얗게 비어 깜빡인다. 가린 쪽은 손가락과 스크린 리더가 닿지 않게 한다 */}
      {hasPhotos && (
        <HeroLayer visible={photosVisible}>
          {/* 사진 칸 밖(위아래 바탕)에서 쓸어도 받도록 화면 전체에 붙인다 */}
          <GestureDetector gesture={photoSwipe}>
            <View style={StyleSheet.absoluteFill}>
              <Animated.View
                testID="hero-photos"
                style={[{ width, height: heroHeight }, photosStyle]}
              >
                <PhotoPager
                  images={images}
                  width={width}
                  height={heroHeight}
                  active={videoActive && photosVisible}
                />
              </Animated.View>
            </View>
          </GestureDetector>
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
            refitKey={sheetIndex}
          />
        </HeroLayer>
      )}
      {showSwipeBand && (
        // 지도에서 위로 쓸기를 받는 띠. 시트 윗변(아래 상태) 바로 위에 두고, 바꾸기 버튼은 이 위에 그린다
        <GestureDetector gesture={mapSwipe}>
          <View
            testID="hero-swipe-band"
            style={[
              styles.swipeBand,
              {
                top: containerHeight - mapBottomInset - SWIPE_UP_BAND_HEIGHT,
                height: SWIPE_UP_BAND_HEIGHT,
              },
            ]}
          />
        </GestureDetector>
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
  swipeBand: { position: 'absolute', left: 0, right: 0 },
  toggleWrap: { position: 'absolute', top: 0, right: TOGGLE_MARGIN },
  toggle: {
    width: TOGGLE_SIZE,
    height: TOGGLE_SIZE,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
