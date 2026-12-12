import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatDateTimeDot } from '@/shared/lib/date';
import { layout, useTheme } from '@/shared/theme';

import { AppText } from './app-text';
import { Avatar } from './avatar';
import { Icon } from './icon';

const AVATAR_SIZE = 36;

type PostAuthorRowProps = {
  imageUrl?: string | null;
  nickname?: string | null;
  /** 작성 시각(UTC 문자열). 기기 시간대로 바꿔 보여 준다 */
  createdAt: string;
  /** 위치. 없으면 addressFallback을 보이고, 그것도 없으면 줄을 빼고 시각까지만 보인다 */
  address?: string | null;
  /** 주소가 없을 때 위치 줄에 보일 글(홈 피드의 '알 수 없음') */
  addressFallback?: string;
  /** 사진과 닉네임을 누르면 부른다(작성자 프로필 열기). 없으면 누를 수 없다 */
  onAuthorPress?: () => void;
  /** ⋮ 버튼을 누르면 부른다(글 메뉴 시트 열기) */
  onMorePress?: () => void;
};

/** 글 머리: 작성자 사진, 닉네임, 작성 시각과 위치, 더 보기 버튼. 홈 피드와 글 상세가 같이 쓴다. */
export function PostAuthorRow({
  imageUrl,
  nickname,
  createdAt,
  address,
  addressFallback,
  onAuthorPress,
  onMorePress,
}: PostAuthorRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const location = address || addressFallback;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole={onAuthorPress ? 'button' : undefined}
        accessibilityLabel={
          onAuthorPress ? t('common.openProfile', { name: nickname ?? '' }) : undefined
        }
        disabled={!onAuthorPress}
        onPress={onAuthorPress}
        style={styles.author}
      >
        <Avatar uri={imageUrl} size={AVATAR_SIZE} />
        <View style={styles.texts}>
          <AppText variant="s" numberOfLines={1}>
            {nickname ?? ''}
          </AppText>
          <AppText variant="xs" tone="secondary">
            {formatDateTimeDot(createdAt)}
          </AppText>
          {/* 위치는 시각 아래 줄에 둔다. addressFallback이 있으면 주소가 없어도 줄을 남겨 높이를 맞춘다 */}
          {location ? (
            <View style={styles.address}>
              <Icon name="locationOn" size={12} color={colors.textSecondary} />
              <AppText variant="xs" tone="secondary" numberOfLines={1} style={styles.shrink}>
                {location}
              </AppText>
            </View>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.moreOptions')}
        onPress={onMorePress}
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
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  texts: { flex: 1, gap: 2 },
  address: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  shrink: { flexShrink: 1 },
  more: { padding: 4 },
});
