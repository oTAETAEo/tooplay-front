import { Image } from 'expo-image';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { formatClipDuration, type LibraryAsset } from '../media-library';

/** 오른쪽 위 고른 순서 동그라미(인스타그램 여러 장 고르기와 비슷한 크기) */
const BADGE = 22;
const BADGE_INSET = 6;

type LibraryTileProps = {
  asset: LibraryAsset;
  size: number;
  /** 고른 순서(1부터). 고르지 않았으면 null */
  order: number | null;
  /** 큰 미리보기에 보이는 칸이면 어둡게 덮는다 */
  previewing: boolean;
  /** 여러 장 고르기일 때만 순서 동그라미를 보인다 */
  multiple: boolean;
  onPress: (asset: LibraryAsset) => void;
};

/** 고르기 화면 격자 한 칸: 썸네일, 고른 순서, 영상 길이 */
export const LibraryTile = memo(function LibraryTile({
  asset,
  size,
  order,
  previewing,
  multiple,
  onPress,
}: LibraryTileProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const duration = formatClipDuration(asset.duration);

  return (
    <Pressable
      onPress={() => onPress(asset)}
      accessibilityRole="button"
      accessibilityLabel={
        asset.type === 'video'
          ? t('postEdit.picker.video', { duration })
          : t('postEdit.picker.photo')
      }
      accessibilityState={{ selected: order !== null }}
      accessibilityValue={
        order === null || !multiple ? undefined : { text: t('postEdit.picker.order', { n: order }) }
      }
      style={{ width: size, height: size, backgroundColor: colors.surfaceSubtle }}
    >
      <Image
        source={{ uri: asset.uri }}
        recyclingKey={asset.id}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      {previewing && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.mediaScrim }]} />
      )}
      {multiple && (
        <View
          style={[
            styles.badge,
            {
              borderRadius: radius.full,
              borderColor: colors.mediaText,
              // 고르면 테두리와 같은 흰 동그라미에 검은 숫자(인스타그램처럼)
              backgroundColor: order === null ? colors.mediaControl : colors.mediaText,
            },
          ]}
        >
          {order !== null && (
            <AppText variant="xs" style={{ color: colors.mediaBadgeText }}>
              {order}
            </AppText>
          )}
        </View>
      )}
      {asset.type === 'video' && (
        <AppText
          variant="xs"
          style={[
            styles.duration,
            { color: colors.mediaText, textShadowColor: colors.mediaShadow },
          ]}
        >
          {duration}
        </AppText>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: BADGE_INSET,
    right: BADGE_INSET,
    width: BADGE,
    height: BADGE,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duration: {
    position: 'absolute',
    right: BADGE_INSET,
    bottom: BADGE_INSET - 2,
    textShadowRadius: 2,
    textShadowOffset: { width: 0, height: 0 },
  },
});
