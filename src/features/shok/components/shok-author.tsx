import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDateTimeDot } from '@/shared/lib/date';
import { radius, useTheme } from '@/shared/theme';
import { AppText, Avatar, Icon } from '@/shared/ui';

import type { ShokPost } from '../types';

/** 작성자 사진 지름. 시안(125px ÷ 2.5 = 50)이 커 보여서 줄였다(사용자 결정, 2026-12-12) */
export const AVATAR_SIZE = 40;
/** 사진과 닉네임 사이 */
export const AUTHOR_GAP = 12;
/** 시안 사진 둘레의 주황 테두리 */
const AVATAR_BORDER = 1.5;
/** 시안 팔로우 버튼 184×66px ÷ 2.5 */
const FOLLOW_WIDTH = 74;
const FOLLOW_HEIGHT = 26;

type ShokAuthorProps = {
  post: ShokPost;
  /** 팔로우 버튼을 보일지. 내 글이거나 작성자, 소셜 정보가 없으면 false */
  canFollow: boolean;
  onToggleFollow: (userId: number, following: boolean) => void;
  /** 사진과 닉네임을 누르면 부른다(작성자 프로필 열기). 없으면 누를 수 없다 */
  onAuthorPress?: () => void;
};

/** 작성자 사진, 닉네임, 작성 시각, 주소, 팔로우 버튼. 미디어 위에 흰 글자로 겹친다. */
export function ShokAuthor({ post, canFollow, onToggleFollow, onAuthorPress }: ShokAuthorProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const imageUrl = post.author?.profile_image_url;
  const address = post.location?.address;
  const userId = post.author?.userId;
  const following = post.social?.isFollowing ?? false;
  const onMedia = { color: colors.mediaText };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole={onAuthorPress ? 'button' : undefined}
        accessibilityLabel={
          onAuthorPress ? t('common.openProfile', { name: post.author?.nickname ?? '' }) : undefined
        }
        disabled={!onAuthorPress}
        onPress={onAuthorPress}
        style={styles.author}
      >
        <Avatar
          uri={imageUrl}
          size={AVATAR_SIZE}
          iconSize={28}
          style={[styles.avatarRing, { borderColor: colors.accent }]}
        />
        <View style={styles.texts}>
          <AppText variant="m" numberOfLines={1} style={onMedia}>
            {post.author?.nickname ?? ''}
          </AppText>
          <AppText variant="s" style={onMedia}>
            {formatDateTimeDot(post.createdAt)}
          </AppText>
          {address ? (
            <View style={styles.address}>
              <Icon name="locationOn" size={14} color={colors.mediaText} />
              <AppText variant="xs" numberOfLines={1} style={[onMedia, styles.shrink]}>
                {address}
              </AppText>
            </View>
          ) : null}
        </View>
      </Pressable>
      {canFollow && userId != null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(following ? 'shok.following' : 'shok.follow')}
          accessibilityState={{ selected: following }}
          onPress={() => onToggleFollow(userId, !following)}
          hitSlop={6}
          style={[
            styles.follow,
            {
              borderColor: colors.mediaText,
              backgroundColor: following ? colors.mediaControl : undefined,
            },
          ]}
        >
          <AppText variant="s" style={onMedia}>
            {t(following ? 'shok.following' : 'shok.follow')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: AUTHOR_GAP },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: AUTHOR_GAP },
  avatarRing: { borderWidth: AVATAR_BORDER },
  texts: { flex: 1, gap: 1 },
  address: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  shrink: { flexShrink: 1 },
  follow: {
    width: FOLLOW_WIDTH,
    height: FOLLOW_HEIGHT,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
