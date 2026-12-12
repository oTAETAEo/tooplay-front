import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Avatar, Icon } from '@/shared/ui';

import type { SearchUser } from '../types';

/** 사진 지름과 X 아이콘 크기. 팔로우 목록 줄(follow-row)과 같은 값 */
const AVATAR_SIZE = 48;
const REMOVE_ICON_SIZE = 22;

type PersonRowProps = {
  user: SearchUser;
  onPress: (user: SearchUser) => void;
  /** 있으면 오른쪽 끝에 X를 그린다(최근 검색에서 지우기) */
  onRemove?: (user: SearchUser) => void;
};

/** 사람 한 줄. 둘째 줄은 상태 메시지와 관계(팔로잉, 친구)를 `·`로 잇고, 둘 다 없으면 그리지 않는다 */
export function PersonRow({ user, onPress, onRemove }: PersonRowProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout } = useTheme();

  const relation = user.followStatus === 'NONE' ? null : t(`search.relation.${user.followStatus}`);
  const subtitle = [user.statusMsg, relation].filter(Boolean).join(' · ');

  return (
    <View
      testID={`person-row-${user.userId}`}
      style={[
        styles.row,
        { paddingHorizontal: layout.screenMargin, paddingVertical: spacing.sm, gap: spacing.md },
      ]}
    >
      {/* X는 이 영역 밖에 둔다. 안에 두면 X를 누를 때 프로필도 열린다 */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={user.nickName}
        onPress={() => onPress(user)}
        style={({ pressed }) => [styles.person, { gap: spacing.md, opacity: pressed ? 0.6 : 1 }]}
      >
        <Avatar uri={user.profileImage} size={AVATAR_SIZE} />
        <View style={styles.text}>
          <AppText variant="s" numberOfLines={1} style={{ fontFamily: fontFamily.semiBold }}>
            {user.nickName}
          </AppText>
          {subtitle ? (
            <AppText variant="s" tone="secondary" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('search.removeRecent')}
          hitSlop={12}
          onPress={() => onRemove(user)}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Icon name="close" size={REMOVE_ICON_SIZE} color={colors.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
});
