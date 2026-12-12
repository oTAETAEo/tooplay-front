import { router } from 'expo-router';
import { Platform, Pressable, Share, StyleSheet, View, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatCount } from '@/shared/lib/number-format';
import { useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

import type { ShokPost } from '../types';

/** 아이콘 크기. 인스타그램 릴스처럼 원 없이 아이콘만 둔다(사용자 결정, 2026-12-12) */
const ICON_SIZE = 30;
/** 버튼 사이 간격 */
const GAP = 18;
/** 아이콘 아래 그림자 퍼짐. 흰 미디어 위에서도 아이콘 테두리가 보일 만큼만 옅게 */
const SHADOW_RADIUS = 3;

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
        icon={liked ? 'favoriteFill' : 'favorite'}
        iconColor={liked ? colors.accent : colors.textInverse}
        label={t(liked ? 'shok.unlike' : 'shok.like')}
        count={post.social?.likeCount ?? 0}
        onPress={() => onToggleLike(post.id, !liked)}
      />
      <ActionButton
        icon="sms"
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

/**
 * 흰 아이콘 둘레의 옅은 그림자. iOS는 배경 없는 뷰의 그림자가 내용(아이콘) 모양을 따른다.
 * Android는 그림자 속성이 배경이 있어야 그려져서 filter의 dropShadow를 쓴다.
 */
function iconShadow(color: string): ViewStyle {
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: color,
      shadowOpacity: 1,
      shadowRadius: SHADOW_RADIUS,
      shadowOffset: { width: 0, height: 1 },
    },
    default: {
      filter: [{ dropShadow: { offsetX: 0, offsetY: 1, standardDeviation: SHADOW_RADIUS, color } }],
    },
  });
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
        <Icon name={icon} size={ICON_SIZE} color={iconColor ?? colors.textInverse} />
      </View>
      {count !== undefined ? (
        <AppText
          variant="xs"
          style={[styles.count, { color: colors.textInverse, textShadowColor: colors.mediaShadow }]}
        >
          {formatCount(count)}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: GAP },
  action: { alignItems: 'center', gap: 2 },
  count: { textShadowOffset: { width: 0, height: 1 }, textShadowRadius: SHADOW_RADIUS },
});
