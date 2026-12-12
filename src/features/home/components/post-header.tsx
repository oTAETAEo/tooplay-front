import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDateTimeDot } from '@/shared/lib/date';
import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import type { HomePost } from '../types';

const AVATAR_SIZE = 36;

/** 작성자 사진, 닉네임, 작성 시각과 주소, 더 보기 버튼 */
export function PostHeader({ post }: { post: HomePost }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const imageUrl = post.author?.profile_image_url;
  const address = post.location?.address;

  return (
    <View style={styles.row}>
      <View style={[styles.avatar, { backgroundColor: colors.surfaceSubtle }]}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Icon name="personFill" size={22} color={colors.textDisabled} />
        )}
      </View>
      <View style={styles.texts}>
        <AppText variant="s" numberOfLines={1}>
          {post.author?.nickname ?? ''}
        </AppText>
        <AppText variant="xs" tone="secondary">
          {formatDateTimeDot(post.createdAt)}
        </AppText>
        {/* 위치는 시각 아래 줄에 둔다. 주소가 없어도 줄을 남겨 카드 높이를 맞춘다 */}
        <View style={styles.address}>
          <Icon name="locationOn" size={12} color={colors.textSecondary} />
          <AppText variant="xs" tone="secondary" numberOfLines={1} style={styles.shrink}>
            {address || t('home.unknownLocation')}
          </AppText>
        </View>
      </View>
      {/* 메뉴(신고, 수정 등)는 아직 없다 */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.moreOptions')}
        hitSlop={8}
        style={styles.more}
      >
        <Icon name="moreVert" size={22} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    paddingVertical: 10,
    gap: 10,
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
  address: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  shrink: { flexShrink: 1 },
  more: { padding: 4 },
});
