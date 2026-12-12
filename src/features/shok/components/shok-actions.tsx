import { router } from 'expo-router';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatCount } from '@/shared/lib/number-format';
import { useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

import type { ShokPost } from '../types';

/** 시안(shok-mockup.png, 2.5배) 버튼 원 88px ÷ 2.5 */
export const SHOK_CONTROL_SIZE = 35;
/** 원 안 아이콘 */
const ICON_SIZE = 22;
/** 시안에서 수가 없는 두 원(공유, 더 보기) 사이 40px ÷ 2.5 */
const GAP = 16;

type ShokActionsProps = {
  post: ShokPost;
  onToggleLike: (postId: number, liked: boolean) => void;
};

/** 오른쪽 세로 버튼: 좋아요, 댓글, 공유, 더 보기. 댓글은 바텀시트(app/post/[postId]/comments)로 연다. */
export function ShokActions({ post, onToggleLike }: ShokActionsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const liked = post.social?.isLiked ?? false;
  const shareUrl = post.social?.url;

  return (
    <View style={styles.column}>
      <ActionButton
        icon="favoriteFill"
        iconColor={liked ? colors.accent : colors.textInverse}
        label={t(liked ? 'shok.unlike' : 'shok.like')}
        count={post.social?.likeCount ?? 0}
        onPress={() => onToggleLike(post.id, !liked)}
      />
      <ActionButton
        icon="smsFill"
        label={t('shok.comment')}
        count={post.social?.commentCount ?? 0}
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
      />
      {shareUrl ? (
        <ActionButton
          icon="share"
          label={t('shok.share')}
          onPress={() => Share.share({ message: shareUrl })}
        />
      ) : null}
      {/* 메뉴(신고 등)는 홈처럼 아직 없다 */}
      <ActionButton icon="moreVert" label={t('shok.moreOptions')} />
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
      hitSlop={6}
      style={styles.action}
    >
      <View style={[styles.circle, { backgroundColor: colors.mediaControl }]}>
        <Icon name={icon} size={ICON_SIZE} color={iconColor ?? colors.textInverse} />
      </View>
      {count !== undefined ? (
        <AppText variant="s" style={{ color: colors.textInverse }}>
          {formatCount(count)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: GAP },
  action: { alignItems: 'center', gap: 4 },
  circle: {
    width: SHOK_CONTROL_SIZE,
    height: SHOK_CONTROL_SIZE,
    borderRadius: SHOK_CONTROL_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
