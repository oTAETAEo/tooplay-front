import { Pressable, Share, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatCount } from '@/shared/lib/number-format';
import { layout, useTheme } from '@/shared/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

const ICON_SIZE = 26;

type PostActionBarProps = {
  liked: boolean;
  likeCount: number;
  commentCount: number;
  /** 공유할 글 주소. 없으면 공유 버튼을 숨긴다 */
  shareUrl?: string | null;
  /** 누르면 바뀔 좋아요 상태를 넘긴다 */
  onToggleLike: (liked: boolean) => void;
  onOpenComments: () => void;
  /** 위아래 여백처럼 화면마다 다른 것 */
  style?: StyleProp<ViewStyle>;
};

/** 좋아요, 댓글, 공유 한 줄. 홈 피드와 글 상세가 같이 쓴다. */
export function PostActionBar({
  liked,
  likeCount,
  commentCount,
  shareUrl,
  onToggleLike,
  onOpenComments,
  style,
}: PostActionBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={[styles.row, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(liked ? 'common.unlike' : 'common.like')}
        onPress={() => onToggleLike(!liked)}
        hitSlop={6}
        style={styles.action}
      >
        <Icon
          name={liked ? 'favoriteFill' : 'favorite'}
          size={ICON_SIZE}
          color={liked ? colors.accent : colors.text}
        />
        <AppText variant="s">{formatCount(likeCount)}</AppText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.comment')}
        onPress={onOpenComments}
        hitSlop={6}
        style={styles.action}
      >
        <Icon name="sms" size={ICON_SIZE} color={colors.text} />
        <AppText variant="s">{formatCount(commentCount)}</AppText>
      </Pressable>
      <View style={styles.spacer} />
      {shareUrl ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.share')}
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
