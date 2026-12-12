import { Image } from 'expo-image';
import { useState } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';

import type { ShokPostMedia } from '../types';
import { ShokVideo } from './shok-video';

const DOT_SIZE = 6;

type ShokMediaProps = {
  media: ShokPostMedia[];
  width: number;
  height: number;
  /** 지금 보이는 글이고 쇽 탭이 보일 때 true */
  active: boolean;
  /** 지금 글이나 바로 앞뒤 글이면 true. 이때만 동영상 플레이어를 만들어 미리 받아 둔다 */
  preload: boolean;
  muted: boolean;
  /** 장 위치 점의 위쪽 위치. 소리 버튼과 같은 줄에 둔다 */
  dotsTop: number;
};

/** 글의 사진과 동영상을 화면 가득 보여 준다. 여러 장이면 옆으로 넘기고 위에 점으로 위치를 보여 준다. */
export function ShokMedia({
  media,
  width,
  height,
  active,
  preload,
  muted,
  dotsTop,
}: ShokMediaProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);

  if (media.length === 0) return null;

  const renderSlide = (item: ShokPostMedia, slideIndex: number) => {
    const isVideo = item.type === 'VIDEO';
    return (
      <View
        testID={`shok-slide-${item.id}`}
        accessibilityLabel={t(isVideo ? 'shok.video' : 'shok.photo')}
        style={{ width, height }}
      >
        {isVideo && preload ? (
          <ShokVideo media={item} active={active && slideIndex === index} muted={muted} />
        ) : (
          <Image
            source={{ uri: (isVideo && item.thumbnailUrl) || item.url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        )}
      </View>
    );
  };

  if (media.length === 1) return renderSlide(media[0]!, 0);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <FlatList
        data={media}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item, index: slideIndex }) => renderSlide(item, slideIndex)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        accessibilityLabel={t('shok.mediaPosition', { n: index + 1, total: media.length })}
      />
      <View style={[styles.dots, { top: dotsTop }]} pointerEvents="none">
        {media.map((item, i) => (
          <View
            key={item.id}
            style={[
              styles.dot,
              { backgroundColor: i === index ? colors.textInverse : colors.mediaControl },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
  },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
});
