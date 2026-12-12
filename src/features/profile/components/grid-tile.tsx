import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';
import { AppText, Icon, iconShadow, type IconName } from '@/shared/ui';

import type { ProfileGridItem } from '../types';

/** 칸 오른쪽 위 표시 아이콘 크기와 칸 가장자리에서 떨어진 거리(인스타그램 격자 표시 비율) */
const BADGE_ICON_SIZE = 20;
const BADGE_INSET = 6;

type GridTileProps = {
  item: ProfileGridItem;
  /** 칸 한 변(pt) */
  size: number;
  onPress: (postId: number) => void;
  /** 새 미디어를 올려 처리 중인 글. 스켈레톤으로 그리고 누를 수 없다(상세가 아직 바뀌지 않았다) */
  processing?: boolean;
};

/**
 * 프로필 격자의 정사각형 칸. 썸네일이 없으면 옅은 바탕에 제목을 보인다.
 * 오른쪽 위에 표시를 하나만 붙인다. 쇽에 올린 글이면 쇽 표시(여러 장이어도), 아니고 미디어가 여러 장이면
 * 여러 장 표시, 한 장이면 없음(사용자 결정, 2026-12-12).
 */
export function GridTile({ item, size, onPress, processing = false }: GridTileProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();

  const badge = badgeOf(item);

  if (processing)
    return (
      <View
        testID={`profile-tile-${item.postId}`}
        accessible
        accessibilityLabel={t('profile.processing')}
        style={[styles.tile, { width: size, height: size, backgroundColor: colors.surfaceSubtle }]}
      >
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );

  return (
    <Pressable
      testID={`profile-tile-${item.postId}`}
      accessibilityRole="button"
      accessibilityLabel={t('profile.openPost')}
      onPress={() => onPress(item.postId)}
      style={[
        styles.tile,
        { width: size, height: size, backgroundColor: colors.surfaceSubtle, padding: spacing.sm },
      ]}
    >
      {item.thumbnail ? (
        <Image
          source={{ uri: item.thumbnail }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : (
        <AppText variant="xs" tone="secondary" numberOfLines={3} style={styles.title}>
          {item.title || t('profile.untitled')}
        </AppText>
      )}
      {badge && (
        <View
          accessibilityLabel={t(badge.labelKey)}
          style={[styles.badge, iconShadow(colors.mediaShadow)]}
        >
          <Icon name={badge.icon} size={BADGE_ICON_SIZE} color={colors.mediaText} />
        </View>
      )}
    </Pressable>
  );
}

type Badge = { icon: IconName; labelKey: 'profile.shokBadge' | 'profile.multipleBadge' };

function badgeOf(item: ProfileGridItem): Badge | null {
  if (item.isShok) return { icon: 'motionPlay', labelKey: 'profile.shokBadge' };
  if (item.mediaCount > 1) return { icon: 'photoLibrary', labelKey: 'profile.multipleBadge' };
  return null;
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  title: { textAlign: 'center' },
  badge: { position: 'absolute', top: BADGE_INSET, right: BADGE_INSET },
});
