import { router } from 'expo-router';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import { formatCount } from '@/shared/lib/number-format';
import type { HomePost } from '../types';

const ICON_SIZE = 26;

type PostActionsProps = {
  post: HomePost;
  onToggleLike: (postId: number, liked: boolean) => void;
};

/** 좋아요, 댓글, 공유. 댓글은 바텀시트(app/post/[postId]/comments)로 연다. */
export function PostActions({ post, onToggleLike }: PostActionsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const liked = post.social?.isLiked ?? false;
  const shareUrl = post.social?.url;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(liked ? 'home.unlike' : 'home.like')}
        onPress={() => onToggleLike(post.id, !liked)}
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
        accessibilityLabel={t('home.comment')}
        onPress={() =>
          router.push({
            pathname: '/post/[postId]/comments',
            params: {
              postId: String(post.id),
              authorId: String(post.author?.userId ?? ''),
              authorName: post.author?.nickname ?? '',
            },
          })
        }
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
          accessibilityLabel={t('home.share')}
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
    paddingVertical: 8,
    gap: 16,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  spacer: { flex: 1 },
});
