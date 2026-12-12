import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { MyProfile } from '@/shared/api/me';
import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Avatar } from '@/shared/ui';

/** 프로필 사진 지름. 인스타그램 프로필(사진 약 86pt)에 맞춘 값 */
const AVATAR_SIZE = 86;
/** 사진 둘레의 옅은 살구색 테두리 두께(프로토타입 docs/design/profile-mockup.png) */
const AVATAR_RING = 3;
/** 프로필 편집 버튼 높이 */
const EDIT_BUTTON_HEIGHT = 36;

type ProfileHeaderProps = {
  profile: MyProfile;
  onEditPress: () => void;
};

/** 사진, 숫자 네 개, 닉네임, 상태 메시지, 프로필 편집 버튼 */
export function ProfileHeader({ profile, onEditPress }: ProfileHeaderProps) {
  const { t } = useTranslation();
  const { colors, spacing, radius, layout } = useTheme();

  const stats = [
    { label: t('profile.stats.activity'), count: profile.activityCount },
    { label: t('profile.stats.follower'), count: profile.followerCount },
    { label: t('profile.stats.following'), count: profile.followingCount },
    { label: t('profile.stats.friend'), count: profile.friendCount },
  ];

  return (
    <View style={{ paddingHorizontal: layout.screenMargin, paddingBottom: spacing.md }}>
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
        <View style={[styles.stats, { marginLeft: spacing.sm }]}>
          {stats.map(({ label, count }) => (
            <View key={label} testID={`profile-stat-${label}`} style={styles.stat}>
              <AppText variant="l">{count.toLocaleString()}</AppText>
              <AppText variant="xs" tone="secondary" numberOfLines={1}>
                {label}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <AppText
        variant="m"
        style={{ fontFamily: fontFamily.semiBold, marginTop: spacing.md }}
        numberOfLines={1}
      >
        {profile.nickName}
      </AppText>
      {profile.statusMsg ? (
        <AppText variant="s" tone="secondary" style={{ marginTop: spacing.xs }}>
          {profile.statusMsg}
        </AppText>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={onEditPress}
        style={({ pressed }) => [
          styles.editButton,
          {
            marginTop: spacing.md,
            borderRadius: radius.sm,
            backgroundColor: colors.accentSubtle,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <AppText variant="s" style={{ color: colors.accent, fontFamily: fontFamily.semiBold }}>
          {t('profile.editProfile')}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  ring: { borderWidth: AVATAR_RING },
  stats: { flex: 1, flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  editButton: { height: EDIT_BUTTON_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
