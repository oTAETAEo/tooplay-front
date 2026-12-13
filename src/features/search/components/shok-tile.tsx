import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ShokTile as ShokTileData } from '@/shared/api/shok-tiles';
import { toLanguage } from '@/shared/i18n';
import { formatCompactCount } from '@/shared/lib/number-format';
import { useTheme } from '@/shared/theme';
import { AppText, Icon, iconShadow } from '@/shared/ui';

/** 칸 세로/가로 비율. 시안 칸 306×411px 근거(약 4:3.0 → 4/3) */
const TILE_RATIO = 4 / 3;
const VIEW_ICON_SIZE = 16;
const VIEW_INSET = 6;

type ShokTileProps = {
  tile: ShokTileData;
  /** 칸 너비(pt) */
  width: number;
  onPress: (postId: number) => void;
};

/** 쇽 격자 한 칸. 세로로 긴 미리보기 위에, 동영상이면 왼쪽 아래에 조회수를 겹친다 */
export function ShokTile({ tile, width, onPress }: ShokTileProps) {
  const { t, i18n } = useTranslation();
  const { colors, spacing } = useTheme();

  const language = toLanguage(i18n.language);
  const media = tile.previewMedia;
  const showViews = media?.type === 'VIDEO' && tile.viewCount != null;

  return (
    <Pressable
      testID={`shok-tile-${tile.postId}`}
      accessibilityRole="button"
      accessibilityLabel={
        showViews
          ? t('common.labelValue', {
              label: t('search.openShok'),
              value: t('search.views', { n: formatCompactCount(tile.viewCount ?? 0, language) }),
            })
          : t('search.openShok')
      }
      onPress={() => onPress(tile.postId)}
      style={{ width, height: width * TILE_RATIO, backgroundColor: colors.surfaceSubtle }}
    >
      {media?.previewUrl ? (
        <Image
          source={{ uri: media.previewUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : null}
      {showViews ? (
        <View
          style={[
            styles.views,
            { left: VIEW_INSET, bottom: VIEW_INSET, gap: spacing.xs },
            iconShadow(colors.mediaShadow),
          ]}
        >
          <Icon name="visibility" size={VIEW_ICON_SIZE} color={colors.mediaText} />
          <AppText variant="xs" style={{ color: colors.mediaText }}>
            {formatCompactCount(tile.viewCount ?? 0, language)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  views: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
});
