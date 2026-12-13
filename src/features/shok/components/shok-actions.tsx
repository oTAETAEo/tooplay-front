import { Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatCount } from '@/shared/lib/number-format';
import { openPostComments, openPostMenu } from '@/shared/lib/post-routes';
import { useTheme } from '@/shared/theme';
import { AppText, ICON_SHADOW_RADIUS, Icon, iconShadow, type IconName } from '@/shared/ui';

import type { ShokPost } from '../types';

/** 아이콘 크기. 인스타그램 릴스처럼 원 없이 아이콘만 둔다(사용자 결정, 2026-12-12) */
export const ICON_SIZE = 30;
/** 버튼 사이 간격 */
export const GAP = 18;
/** 아이콘과 그 아래 수 사이 */
export const COUNT_GAP = 2;

type ShokActionsProps = {
  post: ShokPost;
  onToggleLike: (postId: number, liked: boolean) => void;
};

/**
 * 오른쪽 세로 버튼: 좋아요, 댓글, 공유, 더 보기. 댓글은 바텀시트(app/post/[postId]/comments),
 * 더 보기는 메뉴 시트(app/post/[postId]/menu)로 연다.
 */
export function ShokActions({ post, onToggleLike }: ShokActionsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const liked = post.social?.isLiked ?? false;
  const shareUrl = post.social?.url;

  return (
    <View style={styles.column}>
      <ActionButton
        icon={liked ? 'favoriteFill' : 'favorite'}
        iconColor={liked ? colors.accent : colors.mediaText}
        label={t(liked ? 'common.unlike' : 'common.like')}
        count={post.social?.likeCount ?? 0}
        onPress={() => onToggleLike(post.id, !liked)}
      />
      <ActionButton
        icon="sms"
        label={t('common.comment')}
        count={post.social?.commentCount ?? 0}
        onPress={() =>
          openPostComments({
            postId: post.id,
            authorId: post.author?.userId,
            authorName: post.author?.nickname,
            // 시트가 올라오면 영상이 시트 위로 줄어들어 계속 보인다
            overMedia: true,
          })
        }
      />
      {shareUrl ? (
        <ActionButton
          icon="share"
          label={t('common.share')}
          onPress={() => Share.share({ message: shareUrl })}
        />
      ) : null}
      <ActionButton
        icon="moreVert"
        label={t('common.moreOptions')}
        onPress={() => openPostMenu({ postId: post.id, authorId: post.author?.userId })}
      />
    </View>
  );
}

type ActionButtonProps = {
  icon: IconName;
  iconColor?: string;
  label: string;
  count?: number;
  onPress?: () => void;
};

function ActionButton({ icon, iconColor, label, count, onPress }: ActionButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={styles.action}
    >
      <View style={iconShadow(colors.mediaShadow)}>
        <Icon name={icon} size={ICON_SIZE} color={iconColor ?? colors.mediaText} />
      </View>
      {count !== undefined ? (
        <AppText
          variant="xs"
          style={[styles.count, { color: colors.mediaText, textShadowColor: colors.mediaShadow }]}
        >
          {formatCount(count)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: GAP },
  action: { alignItems: 'center', gap: COUNT_GAP },
  count: { textShadowOffset: { width: 0, height: 1 }, textShadowRadius: ICON_SHADOW_RADIUS },
});
