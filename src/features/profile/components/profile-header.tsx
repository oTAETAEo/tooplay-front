import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { MyProfile } from '@/shared/api/me';
import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Avatar } from '@/shared/ui';

/** 프로필 사진 지름. 인스타그램 프로필(사진 약 86pt)에 맞춘 값 */
const AVATAR_SIZE = 86;
/** 사진 둘레의 옅은 살구색 테두리 두께(프로토타입 docs/design/profile-mockup.png) */
const AVATAR_RING = 3;
/** 프로필 편집 버튼 높이. 인스타그램 프로필의 회색 버튼처럼 낮게 둔다 */
const EDIT_BUTTON_HEIGHT = 32;

/** 누르면 목록이 열리는 숫자. 팔로우 목록 화면의 탭 이름(`?tab=`)과 같다 */
export type ProfileFollowStat = 'followers' | 'followings' | 'friends';

type ProfileHeaderProps = {
  profile: MyProfile;
  onEditPress: () => void;
  onStatPress: (stat: ProfileFollowStat) => void;
};

/**
 * 사진 오른쪽에 닉네임, 상태 메시지, 숫자 네 개(왼쪽 정렬)를 차례로 두고, 아래에 프로필 편집 버튼.
 * 간격은 인스타그램 프로필처럼 덩어리마다 넉넉히 띄운다(사용자가 준 참고 사진, 2026-12-12).
 */
export function ProfileHeader({ profile, onEditPress, onStatPress }: ProfileHeaderProps) {
  const { t } = useTranslation();
  const { colors, spacing, radius, layout } = useTheme();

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
        paddingBottom: spacing.lg,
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
                    {count.toLocaleString()}
                  </AppText>
                  <AppText variant="xs" tone="secondary" numberOfLines={1}>
                    {label}
                  </AppText>
                </>
              );
              const style = [styles.stat, { gap: spacing.xs }];
              return opens ? (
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

      <Pressable
        accessibilityRole="button"
        onPress={onEditPress}
        style={({ pressed }) => [
          styles.editButton,
          {
            marginTop: spacing.lg,
            borderRadius: radius.sm,
            backgroundColor: colors.secondaryButton,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <AppText variant="s" style={{ fontFamily: fontFamily.semiBold }}>
          {t('profile.editProfile')}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderWidth: AVATAR_RING },
  info: { flex: 1 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'flex-start' },
  editButton: { height: EDIT_BUTTON_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
