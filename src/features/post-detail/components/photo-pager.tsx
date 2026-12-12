import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { InlineVideo, MUTE_BUTTON_SIZE, PageDots, usePageIndex, VideoBadge } from '@/shared/ui';

import type { DetailMedia } from '../types';

/** 점이 사진 아래 끝에서 떨어진 거리(pt). 오른쪽 아래 바꾸기 버튼의 아래 여백(12)과 같다 */
const DOTS_BOTTOM = 12;
/** 오른쪽 아래 지도·사진 바꾸기 버튼(post-hero.tsx)의 한 변과 여백(pt) */
const TOGGLE_SIZE = 40;
const TOGGLE_MARGIN = 12;
/**
 * 동영상 소리 버튼은 바꾸기 버튼과 겹치지 않게 왼쪽 아래에 두고, 바꾸기 버튼과 가운데 높이를 맞춘다.
 * 왼쪽 여백도 바꾸기 버튼의 오른쪽 여백과 같게 한다
 */
const MUTE_BUTTON_POSITION = {
  left: TOGGLE_MARGIN,
  right: undefined,
  bottom: TOGGLE_MARGIN + (TOGGLE_SIZE - MUTE_BUTTON_SIZE) / 2,
};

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
  /** 글 상세가 보이고 이 영역이 화면에 있을 때 true. 이때 지금 장의 동영상을 재생한다 */
  active?: boolean;
};

/**
 * 사진을 한 장씩 넘겨 본다. 칸보다 비율이 다르면 가운데를 채워 자른다.
 * 동영상은 홈 피드처럼 지금 장일 때 소리 없이 재생하고(ADR-0013), 플레이어는 지금 장과 앞뒤 장에만 만든다.
 */
export function PhotoPager({ images, width, height, active = false }: PhotoPagerProps) {
  const { colors } = useTheme();
  const { index, onMomentumScrollEnd } = usePageIndex(width);
  const items = sortMedia(images);
  // 인스타그램처럼 소리는 꺼진 채 시작한다. 켜면 이 글의 다른 영상도 소리를 켠 채 재생한다
  const [muted, setMuted] = useState(true);

  return (
    // 점은 사진 위에 겹친다. 지도와 같은 높이를 지켜야 사진과 지도를 바꿔도 아래 내용이 움직이지 않는다
    <View testID="photo-pager" style={{ width, height }}>
      <FlatList
        data={items}
        keyExtractor={(item, i) => `${item.url}-${i}`}
        renderItem={({ item, index: slideIndex }) => {
          const isVideo = item.type === 'VIDEO';
          return (
            <View style={{ width, height, backgroundColor: colors.surfaceSubtle }}>
              {isVideo && Math.abs(slideIndex - index) <= 1 ? (
                <InlineVideo
                  url={item.url}
                  thumbnailUrl={item.thumbnail_url}
                  active={active && slideIndex === index}
                  muted={muted}
                  onToggleMuted={() => setMuted((value) => !value)}
                  muteButtonStyle={MUTE_BUTTON_POSITION}
                />
              ) : (
                <>
                  <Image
                    source={{ uri: (isVideo && item.thumbnail_url) || item.url }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={150}
                  />
                  {isVideo && <VideoBadge />}
                </>
              )}
            </View>
          );
        }}
        // 넘긴 장이 바뀌면 재생할 영상과 플레이어를 만들 장이 바뀐다
        extraData={`${index}-${active}-${muted}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />
      <PageDots
        testID="photo-dots"
        count={items.length}
        index={index}
        activeColor={colors.accent}
        inactiveColor={colors.textInverse}
        // 밝은 사진 위에서도 흰 점이 보이게 옅은 그림자를 깐다
        shadowColor={colors.mediaShadow}
        style={styles.dots}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { position: 'absolute', bottom: DOTS_BOTTOM, alignSelf: 'center' },
});
