import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatRelativeTime } from '@/shared/lib/date';
import { layout, spacing, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import type { PostComment } from '../types';

/** 피드 글 머리의 작성자 사진과 같은 크기 */
const AVATAR_SIZE = 36;

type CommentItemProps = {
  comment: PostComment;
  /** 길게 누르면 삭제, 신고 메뉴를 연다 */
  onLongPress: (comment: PostComment) => void;
};

/** 댓글 한 줄: 작성자 사진, 닉네임과 상대 시간, 내용 */
export function CommentItem({ comment, onLongPress }: CommentItemProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const imageUrl = comment.author?.profileImageUrl;

  return (
    <Pressable
      onLongPress={() => onLongPress(comment)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceSubtle }]}
    >
      <View style={[styles.avatar, { backgroundColor: colors.surfaceSubtle }]}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Icon name="personFill" size={22} color={colors.textDisabled} />
        )}
      </View>
      <View style={styles.texts}>
        <View style={styles.meta}>
          <AppText variant="xs" numberOfLines={1} style={styles.shrink}>
            {comment.author?.nickname ?? t('comments.unknownAuthor')}
          </AppText>
          <AppText variant="xs" tone="secondary">
            {formatRelativeTime(comment.createdAt)}
          </AppText>
        </View>
        <AppText variant="s">{comment.content}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + spacing.xs,
    paddingHorizontal: layout.screenMargin,
    paddingVertical: spacing.sm + spacing.xs,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  shrink: { flexShrink: 1 },
});
