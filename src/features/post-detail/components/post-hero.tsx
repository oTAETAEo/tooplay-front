import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { getMapboxConfig, type MapboxConfig } from '@/shared/lib/mapbox';
import { radius, useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

import type { DetailMedia, PostDetail } from '../types';
import { PhotoPager } from './photo-pager';
import { RouteMap } from './route-map';

/** 시안의 사진 바꾸기 버튼 한 변(pt) */
const TOGGLE_SIZE = 40;
const TOGGLE_MARGIN = 12;

/** 맨 위 영역에 그릴 것(지도나 사진)이 있는지. 지도는 토큰과 경로가 둘 다 있어야 한다 */
export function hasHero(post: PostDetail, config: MapboxConfig | null): boolean {
  return Boolean((config && post.map?.encoded_polyline) || post.images.length > 0);
}

type PostHeroProps = {
  map: PostDetail['map'];
  images: DetailMedia[];
  /** 영역 가로(pt) */
  width: number;
  /** 영역 세로(pt). 지도와 사진이 같은 높이를 써서 바꿔도 아래 내용이 움직이지 않는다 */
  height: number;
  /** 지도에 손가락이 닿아 있는지 알린다(RouteMap의 onTouchingChange) */
  onMapTouchingChange?: (touching: boolean) => void;
  /** 글 상세가 보이고 이 영역이 화면에 있을 때 true. 사진 넘겨보기의 동영상을 재생한다 */
  videoActive?: boolean;
};

/**
 * 글 상세 맨 위. 움직이는 지도와 사진 넘겨보기를 오른쪽 아래 버튼으로 바꾼다.
 * 지도를 만질 때마다 화면이 스크롤을 켜고 끄며 다시 그려지니, props가 같으면 다시 그리지 않는다.
 */
export const PostHero = memo(function PostHero({
  map,
  images,
  width,
  height,
  onMapTouchingChange,
  videoActive = false,
}: PostHeroProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [showPhotos, setShowPhotos] = useState(false);
  const config = getMapboxConfig();

  const hasMap = Boolean(config && map?.encoded_polyline);
  const hasPhotos = images.length > 0;
  if (!hasMap && !hasPhotos) return null;

  // 지도가 없으면 사진, 사진이 없으면 지도, 둘 다 있으면 지도부터 보인다
  const photosVisible = hasPhotos && (!hasMap || showPhotos);
  const canToggle = hasMap && hasPhotos;

  return (
    <View>
      {photosVisible || !config || !map ? (
        <PhotoPager images={images} width={width} height={height} active={videoActive} />
      ) : (
        <RouteMap
          map={map}
          width={width}
          height={height}
          config={config}
          onTouchingChange={onMapTouchingChange}
        />
      )}
      {canToggle && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(photosVisible ? 'postDetail.showMap' : 'postDetail.showPhotos')}
          onPress={() => setShowPhotos((prev) => !prev)}
          style={[
            styles.toggle,
            { top: height - TOGGLE_SIZE - TOGGLE_MARGIN, backgroundColor: colors.accent },
          ]}
          hitSlop={4}
        >
          <Icon name={photosVisible ? 'map' : 'photoLibrary'} size={24} color={colors.onPrimary} />
        </Pressable>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  toggle: {
    position: 'absolute',
    right: TOGGLE_MARGIN,
    width: TOGGLE_SIZE,
    height: TOGGLE_SIZE,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
