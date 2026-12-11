import { Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatCount } from '@/shared/lib/number-format';
import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import type { PostDetail } from '../types';

const ICON_SIZE = 26;

type SocialBoxProps = {
  post: PostDetail;
  onToggleLike: (liked: boolean) => void;
  onOpenComments: () => void;
};

/** 좋아요, 댓글, 공유 한 줄. 피드의 버튼 줄처럼 테두리 없이 둔다. */
export function SocialBox({ post, onToggleLike, onOpenComments }: SocialBoxProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const liked = post.social?.isLiked ?? false;
  const shareUrl = post.social?.url;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(liked ? 'postDetail.unlike' : 'postDetail.like')}
        onPress={() => onToggleLike(!liked)}
        hitSlop={6}
        style={styles.action}
      >
        <Icon
          name={liked ? 'favoriteFill' : 'favorite'}
          size={ICON_SIZE}
          color={liked ? colors.accent : colors.text}
        />
        <AppText variant="s">{formatCount(post.social?.likeCount ?? 0)}</AppText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('postDetail.comment')}
        onPress={onOpenComments}
        hitSlop={6}
        style={styles.action}
      >
        <Icon name="sms" size={ICON_SIZE} color={colors.text} />
        <AppText variant="s">{formatCount(post.social?.commentCount ?? 0)}</AppText>
      </Pressable>
      <View style={styles.spacer} />
      {shareUrl ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('postDetail.share')}
          onPress={() => Share.share({ message: shareUrl })}
          hitSlop={6}
        >
          <Icon name="share" size={ICON_SIZE} color={colors.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    gap: 16,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  spacer: { flex: 1 },
});
