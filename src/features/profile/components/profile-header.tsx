import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { MyProfile } from '@/shared/api/me';
import { formatCount } from '@/shared/lib/number-format';
import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Avatar } from '@/shared/ui';

/** 프로필 사진 지름. 인스타그램 프로필(사진 약 86pt)에 맞춘 값 */
const AVATAR_SIZE = 86;
/** 사진 둘레의 옅은 살구색 테두리 두께(프로토타입 docs/design/profile-mockup.png) */
const AVATAR_RING = 3;
/** 머리 아래 버튼(프로필 편집, 팔로우) 높이. 인스타그램 프로필의 버튼처럼 낮게 둔다 */
const ACTION_BUTTON_HEIGHT = 32;

/** 머리 아래 버튼. primary는 주황 채움(팔로우), secondary는 회색 채움(프로필 편집, 팔로잉) */
export type ProfileAction = {
  label: string;
  onPress: () => void;
  tone: 'primary' | 'secondary';
};

/** 누르면 목록이 열리는 숫자. 팔로우 목록 화면의 탭 이름(`?tab=`)과 같다 */
export type ProfileFollowStat = 'followers' | 'followings' | 'friends';

type ProfileHeaderProps = {
  profile: MyProfile;
  /** 없으면 버튼을 그리지 않는다(팔로우할 수 없는 비공개 계정, ADR-0012) */
  action?: ProfileAction;
  /** 팔로워·팔로잉·친구 숫자를 누르면 부른다. 없으면 숫자를 누를 수 없다(남의 목록 화면은 아직 없다) */
  onStatPress?: (stat: ProfileFollowStat) => void;
  /** 머리 아래 여백(pt). 기본은 spacing.lg이고, 바로 아래 격자 탭이 붙으면 줄인다 */
  bottomSpacing?: number;
};

/**
 * 사진 오른쪽에 닉네임, 상태 메시지, 숫자 네 개(왼쪽 정렬)를 차례로 두고, 아래에 버튼 하나.
 * 간격은 인스타그램 프로필처럼 덩어리마다 넉넉히 띄운다(사용자가 준 참고 사진, 2026-12-12).
 */
export function ProfileHeader({ profile, action, onStatPress, bottomSpacing }: ProfileHeaderProps) {
  const { t } = useTranslation();
  const { colors, spacing, radius, layout } = useTheme();
  const primary = action?.tone === 'primary';

  // 운동기록은 아직 열 화면이 없어 누를 수 없다
  const stats: { label: string; count: number; opens?: ProfileFollowStat }[] = [
    { label: t('profile.stats.activity'), count: profile.activityCount },
    { label: t('profile.stats.follower'), count: profile.followerCount, opens: 'followers' },
    { label: t('profile.stats.following'), count: profile.followingCount, opens: 'followings' },
    { label: t('profile.stats.friend'), count: profile.friendCount, opens: 'friends' },
  ];

  return (
    <View
      style={{
        paddingHorizontal: layout.screenMargin,
        paddingTop: spacing.sm,
        paddingBottom: bottomSpacing ?? spacing.lg,
      }}
    >
      <View style={styles.row}>
        <View
          accessibilityLabel={t('profile.photo')}
          style={[
            styles.ring,
            { borderColor: colors.accentSubtle, borderRadius: (AVATAR_SIZE + AVATAR_RING * 2) / 2 },
          ]}
        >
          <Avatar uri={profile.profileImage} size={AVATAR_SIZE} />
        </View>
        <View style={[styles.info, { marginLeft: spacing.lg }]}>
          <AppText variant="l" numberOfLines={1}>
            {profile.nickName}
          </AppText>
          {profile.statusMsg ? (
            <AppText
              variant="s"
              tone="secondary"
              numberOfLines={2}
              style={{ marginTop: spacing.xs }}
            >
              {profile.statusMsg}
            </AppText>
          ) : null}
          <View style={[styles.stats, { marginTop: spacing.md }]}>
            {stats.map(({ label, count, opens }) => {
              const content = (
                <>
                  <AppText variant="m" style={{ fontFamily: fontFamily.semiBold }}>
                    {formatCount(count)}
                  </AppText>
                  <AppText variant="xs" tone="secondary" numberOfLines={1}>
                    {label}
                  </AppText>
                </>
              );
              const style = [styles.stat, { gap: spacing.xs }];
              return opens && onStatPress ? (
                <Pressable
                  key={label}
                  testID={`profile-stat-${label}`}
                  accessibilityRole="button"
                  onPress={() => onStatPress(opens)}
                  style={({ pressed }) => [style, { opacity: pressed ? 0.5 : 1 }]}
                >
                  {content}
                </Pressable>
              ) : (
                <View key={label} testID={`profile-stat-${label}`} style={style}>
                  {content}
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [
            styles.actionButton,
            {
              marginTop: spacing.lg,
              borderRadius: radius.sm,
              backgroundColor: primary ? colors.accent : colors.secondaryButton,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <AppText
            variant="s"
            style={{
              fontFamily: fontFamily.semiBold,
              color: primary ? colors.onPrimary : colors.text,
            }}
          >
            {action.label}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderWidth: AVATAR_RING },
  info: { flex: 1 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'flex-start' },
  actionButton: { height: ACTION_BUTTON_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
