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
import { Icon } from '@/shared/ui';

import type { DetailMedia } from '../types';

const DOT_SIZE = 6;

/** order 오름차순, order가 없는 것은 맨 뒤. 같으면 받은 순서를 지킨다 */
function sortMedia(images: DetailMedia[]): DetailMedia[] {
  return images
    .map((media, i) => ({ media, i }))
    .sort(
      (a, b) =>
        (a.media.order ?? Number.POSITIVE_INFINITY) - (b.media.order ?? Number.POSITIVE_INFINITY) ||
        a.i - b.i,
    )
    .map(({ media }) => media);
}

type PhotoPagerProps = {
  images: DetailMedia[];
  /** 한 장의 가로(pt). 한 장씩 넘기는 폭이다 */
  width: number;
  /** 한 장의 세로(pt) */
  height: number;
};

/** 사진을 한 장씩 넘겨 본다. 칸보다 비율이 다르면 가운데를 채워 자른다. 동영상은 썸네일에 재생 표시를 단다. */
export function PhotoPager({ images, width, height }: PhotoPagerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const items = sortMedia(images);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <View testID="photo-pager">
      <FlatList
        data={items}
        keyExtractor={(item, i) => `${item.url}-${i}`}
        renderItem={({ item }) => (
          <View style={{ width, height, backgroundColor: colors.surfaceSubtle }}>
            <Image
              source={{ uri: (item.type === 'VIDEO' && item.thumbnail_url) || item.url }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={150}
            />
            {item.type === 'VIDEO' && (
              <View style={styles.videoBadge} accessibilityLabel={t('postDetail.video')}>
                <Icon name="playCircle" size={48} color={colors.textInverse} />
              </View>
            )}
          </View>
        )}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />
      {items.length > 1 && (
        <View testID="photo-dots" style={styles.dots}>
          {items.map((item, i) => (
            <View
              key={`${item.url}-${i}`}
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
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 4, paddingTop: 8 },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
});
