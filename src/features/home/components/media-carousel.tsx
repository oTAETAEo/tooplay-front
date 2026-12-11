import { Image } from 'expo-image';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

import { getMapboxConfig, type MapboxConfig } from '@/shared/lib/mapbox';
import type { HomePost, HomePostMedia } from '../types';
import { RouteMapImage } from './route-map-image';

type Slide =
  | { kind: 'media'; key: string; media: HomePostMedia }
  | { kind: 'map'; key: string; map: NonNullable<HomePost['map']>; config: MapboxConfig };

/** 사진, 동영상 썸네일 순서 그대로 두고 경로 지도를 마지막 장으로 붙인다. 토큰이 없으면 지도는 뺀다. */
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

const DOT_SIZE = 6;

type MediaCarouselProps = {
  post: HomePost;
  /** 화면 가로. 한 장은 이 크기의 정사각형이다 */
  width: number;
  /** 사진이나 지도를 누르면 부른다 */
  onOpen: () => void;
};

/** 인스타그램처럼 화면 가로를 꽉 채운 정사각형을 한 장씩 넘겨 본다. */
export function MediaCarousel({ post, width, onOpen }: MediaCarouselProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const slides = toSlides(post);

  if (slides.length === 0) return null;

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  const renderSlide = ({ item }: { item: Slide }) => {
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
    const isVideo = item.media.type === 'VIDEO';
    return (
      <Pressable
        testID={`media-slide-${item.key}`}
        accessibilityRole="button"
        accessibilityLabel={isVideo ? t('home.video') : t('home.openPost')}
        accessibilityHint={isVideo ? t('home.openPost') : undefined}
        onPress={onOpen}
        style={{ width, height: width, backgroundColor: colors.surfaceSubtle }}
      >
        <Image
          source={{ uri: (isVideo && item.media.thumbnailUrl) || item.media.url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
        />
        {isVideo && (
          <View style={styles.videoBadge} accessibilityLabel={t('home.video')}>
            <Icon name="playCircle" size={48} color={colors.textInverse} />
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View testID="media-carousel">
      <FlatList
        data={slides}
        keyExtractor={(item) => item.key}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        accessibilityLabel={t('home.mediaPosition', { n: index + 1, total: slides.length })}
      />
      {slides.length > 1 && (
        <View testID="media-dots" style={styles.dots}>
          {slides.map((slide, i) => (
            <View
              key={slide.key}
              style={[
                styles.dot,
                { backgroundColor: i === index ? colors.accent : colors.borderStrong },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  videoBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 8,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
  },
});
