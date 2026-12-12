import { Pressable, StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Avatar, Icon } from '@/shared/ui';

import type { FollowUser } from '../types';

/** 사진 지름. 사용자가 준 인스타그램 캡처(3배, 폭 924px)에서 약 120px을 360pt 폭으로 옮긴 값 */
const AVATAR_SIZE = 48;
/** X 아이콘 크기(같은 캡처 기준) */
const REMOVE_ICON_SIZE = 22;

type FollowRowProps = {
  user: FollowUser;
  /** X 버튼의 접근성 이름(팔로워 삭제, 팔로우 취소) */
  removeLabel?: string;
  /** 있으면 오른쪽 끝에 X를 그린다. 친구 탭과 남의 목록은 넘기지 않는다 */
  onRemovePress?: (user: FollowUser) => void;
  /** 사진이나 닉네임을 누르면 부른다(그 사람의 프로필을 연다) */
  onPress: (user: FollowUser) => void;
};

/** 사진, 닉네임, 상태 메시지 한 줄. 상태 메시지가 없으면 닉네임만 */
export function FollowRow({ user, removeLabel, onRemovePress, onPress }: FollowRowProps) {
  const { colors, spacing, layout } = useTheme();

  return (
    <View
      testID={`follow-row-${user.userId}`}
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
          {user.statusMsg ? (
            <AppText variant="s" tone="secondary" numberOfLines={1}>
              {user.statusMsg}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      {onRemovePress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={removeLabel}
          hitSlop={12}
          onPress={() => onRemovePress(user)}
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
