import { Image } from 'expo-image';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';
import { InlineVideo, PageDots, usePageIndex } from '@/shared/ui';
import { TabSwipeArea } from '@/shared/ui/tab-pager-swipe';

import { getMapboxConfig, type MapboxConfig } from '@/shared/lib/mapbox';
import type { HomePost, HomePostMedia } from '../types';
import { RouteMapImage } from './route-map-image';

type Slide =
  | { kind: 'media'; key: string; media: HomePostMedia }
  | { kind: 'map'; key: string; map: NonNullable<HomePost['map']>; config: MapboxConfig };

/** 사진, 동영상 순서 그대로 두고 경로 지도를 마지막 장으로 붙인다. 토큰이 없으면 지도는 뺀다. */
function toSlides(post: HomePost): Slide[] {
  const slides: Slide[] = post.media.map((media) => ({
    kind: 'media',
    key: `${media.type === 'VIDEO' ? 'video' : 'photo'}-${media.id}`,
    media,
  }));
  const config = getMapboxConfig();
  if (config && post.map?.encodedPolyline) {
    slides.push({ kind: 'map', key: 'map', map: post.map, config });
  }
  return slides;
}

type MediaCarouselProps = {
  post: HomePost;
  /** 화면 가로. 한 장은 이 크기의 정사각형이다 */
  width: number;
  /** 사진이나 지도를 누르면 부른다. 동영상은 누르면 멈추고 다시 튼다 */
  onOpen: () => void;
  /** 화면에 가장 잘 보이는 글이고 홈 탭이 보일 때 true. 이때 지금 장의 동영상을 재생한다 */
  active?: boolean;
  /** 지금 글이나 바로 앞뒤 글이면 true. 이때만 동영상 플레이어를 만들어 미리 받아 둔다 */
  preload?: boolean;
  /** 피드 전체가 함께 쓰는 소리 꺼짐 상태 */
  muted?: boolean;
  onToggleMuted?: () => void;
};

/**
 * 인스타그램처럼 화면 가로를 꽉 채운 정사각형을 한 장씩 넘겨 본다. 한 장뿐이면 넘길 장이 없으니,
 * 옆으로 끌면 장이 당겨지는 대신 아래 탭이 손가락을 따라 옆 탭으로 넘어간다(사용자 요청 2026-12-13, ADR-0015).
 */
export function MediaCarousel({
  post,
  width,
  onOpen,
  active = false,
  preload = false,
  muted = true,
  onToggleMuted = () => undefined,
}: MediaCarouselProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { index, onMomentumScrollEnd } = usePageIndex(width);
  const slides = toSlides(post);

  if (slides.length === 0) return null;

  const renderSlide = ({ item, index: slideIndex }: { item: Slide; index: number }) => {
    if (item.kind === 'map') {
      return (
        <Pressable
          testID="media-slide-map"
          accessibilityRole="button"
          // 슬라이드가 내용을 설명하는 라벨을 갖고, 누르면 하는 일은 힌트로 알린다
          accessibilityLabel={t('home.routeMap')}
          accessibilityHint={t('home.openPost')}
          onPress={onOpen}
        >
          <RouteMapImage map={item.map} size={width} config={item.config} />
        </Pressable>
      );
    }
    if (item.media.type === 'VIDEO') {
      // 미리 받기를 켜고 꺼도 같은 InlineVideo를 그려 썸네일을 다시 만들지 않는다(흰 깜빡임 방지)
      return (
        <View
          testID={`media-slide-${item.key}`}
          style={{ width, height: width, backgroundColor: colors.surfaceSubtle }}
        >
          <InlineVideo
            url={item.media.url}
            thumbnailUrl={item.media.thumbnailUrl}
            preload={preload}
            active={active && slideIndex === index}
            muted={muted}
            onToggleMuted={onToggleMuted}
          />
        </View>
      );
    }
    return (
      <Pressable
        testID={`media-slide-${item.key}`}
        accessibilityRole="button"
        accessibilityLabel={t('home.openPost')}
        onPress={onOpen}
        style={{ width, height: width, backgroundColor: colors.surfaceSubtle }}
      >
        <Image
          source={{ uri: item.media.url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
        />
      </Pressable>
    );
  };

  if (slides.length === 1) {
    // 가로 목록을 두지 않아 끌어도 장이 당겨지지 않는다
    return (
      <View testID="media-carousel">
        <TabSwipeArea testID="media-tab-swipe">
          {renderSlide({ item: slides[0], index: 0 })}
        </TabSwipeArea>
      </View>
    );
  }

  return (
    <View testID="media-carousel">
      <FlatList
        data={slides}
        keyExtractor={(item) => item.key}
        renderItem={renderSlide}
        // 넘긴 장이 바뀌거나 재생할 글이 바뀌면 동영상 장을 다시 그린다
        extraData={`${index}-${active}-${preload}-${muted}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        accessibilityLabel={t('home.mediaPosition', { n: index + 1, total: slides.length })}
      />
      <PageDots
        testID="media-dots"
        count={slides.length}
        index={index}
        activeColor={colors.accent}
        inactiveColor={colors.indicatorInactive}
        // 경로 지도는 늘 마지막 장이라, 마지막 점을 지도 아이콘으로 그려 지도가 있다는 걸 알린다
        lastIcon={slides[slides.length - 1].kind === 'map' ? 'mapFill' : undefined}
        style={styles.dots}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { paddingTop: 8 },
});
