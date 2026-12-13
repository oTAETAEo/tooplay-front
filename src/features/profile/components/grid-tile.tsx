import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { toLanguage } from '@/shared/i18n';
import { formatCompactCount } from '@/shared/lib/number-format';
import { useTheme } from '@/shared/theme';
import { AppText, Icon, iconShadow, type IconName } from '@/shared/ui';

import type { ProfileGridItem } from '../types';

/** 칸 오른쪽 위 표시 아이콘 크기와 칸 가장자리에서 떨어진 거리(인스타그램 격자 표시 비율) */
const BADGE_ICON_SIZE = 20;
const BADGE_INSET = 6;
/*
 * 왼쪽 아래 조회수. 사용자가 준 인스타그램 프로필 캡처(폭 924px, 2026-12-13)를 360pt 폭으로 옮긴 값이다.
 * 칸 왼쪽에서 눈 아이콘까지 18px(약 7pt), 숫자 아래 끝이 칸 아래에서 24px(약 9pt, 글자 상자로는 약 6pt),
 * 숫자 높이 19px(칸 폭의 약 6%, 12pt 글자), 아이콘과 숫자 사이 13px(약 5pt)
 */
const VIEW_ICON_SIZE = 12;
const VIEW_INSET_LEFT = 7;
const VIEW_INSET_BOTTOM = 6;
/**
 * 조회수 그림자 반경. 흰 바탕 사진(화면 캡처 등) 위에서 흰 글자가 묻혀 다른 표시(3)보다 넓고 진하게 둔다
 * (사용자 결정, 2026-12-13)
 */
const VIEW_SHADOW_RADIUS = 2;

type GridTileProps = {
  item: ProfileGridItem;
  /** 칸 폭과 높이(pt). 전체 탭은 3:4, 쇽 탭은 9:16이다 */
  width: number;
  height: number;
  onPress: (postId: number) => void;
  /** 새 미디어를 올려 처리 중인 글. 스켈레톤으로 그리고 누를 수 없다(상세가 아직 바뀌지 않았다) */
  processing?: boolean;
  /** 오른쪽 위 표시를 붙일지. 쇽 탭은 모두 쇽 글이라 붙이지 않는다(인스타그램 릴스 탭처럼) */
  showBadge?: boolean;
};

/**
 * 프로필 격자의 칸. 썸네일이 없으면 옅은 바탕에 제목을 보인다.
 * 오른쪽 위에 표시를 하나만 붙인다. 쇽에 올린 글이면 쇽 표시(여러 장이어도), 아니고 미디어가 여러 장이면
 * 여러 장 표시, 한 장이면 없음(사용자 결정, 2026-12-12).
 */
export function GridTile({
  item,
  width,
  height,
  onPress,
  processing = false,
  showBadge = true,
}: GridTileProps) {
  const { t, i18n } = useTranslation();
  const { colors, spacing } = useTheme();

  const badge = showBadge ? badgeOf(item) : null;
  const language = toLanguage(i18n.language);
  // 사진 글도 영상 글도 붙인다(사용자 결정, 2026-12-13). 썸네일이 없는 칸은 옅은 바탕이라 흰 글자가 보이지 않아 뺀다
  const views =
    item.thumbnail && item.viewCount != null ? formatCompactCount(item.viewCount, language) : null;

  if (processing)
    return (
      <View
        testID={`profile-tile-${item.postId}`}
        accessible
        accessibilityLabel={t('profile.processing')}
        style={[styles.tile, { width, height, backgroundColor: colors.surfaceSubtle }]}
      >
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );

  return (
    <Pressable
      testID={`profile-tile-${item.postId}`}
      accessibilityRole="button"
      accessibilityLabel={
        views == null
          ? t('profile.openPost')
          : t('common.labelValue', {
              label: t('profile.openPost'),
              value: t('profile.views', { n: views }),
            })
      }
      onPress={() => onPress(item.postId)}
      style={[
        styles.tile,
        { width, height, backgroundColor: colors.surfaceSubtle, padding: spacing.sm },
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
      {views != null && (
        <View
          testID={`profile-tile-views-${item.postId}`}
          style={[styles.views, iconShadow(colors.mediaShadowStrong, VIEW_SHADOW_RADIUS)]}
        >
          {/* 그림자 하나로는 흰 바탕에서 옅어서, 같은 그림자를 한 겹 더 겹쳐 진하게 한다 */}
          <View
            style={[
              styles.viewsRow,
              { gap: spacing.xs },
              iconShadow(colors.mediaShadowStrong, VIEW_SHADOW_RADIUS),
            ]}
          >
            <Icon name="visibility" size={VIEW_ICON_SIZE} color={colors.mediaText} />
            <AppText variant="xxs" style={{ color: colors.mediaText }}>
              {views}
            </AppText>
          </View>
        </View>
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
  views: {
    position: 'absolute',
    left: VIEW_INSET_LEFT,
    bottom: VIEW_INSET_BOTTOM,
  },
  viewsRow: { flexDirection: 'row', alignItems: 'center' },
});
