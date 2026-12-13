import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useMyProfile } from '@/shared/api/me';
import { useHasUnreadNotifications } from '@/shared/api/notifications';
import { openNotifications } from '@/shared/lib/notification-routes';
import { layout, useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

const WORDMARK = require('@/assets/images/home/home-wordmark.png');
/** 시안(홈 프레임 1000px ≈ 360pt)에서 로고 가로 약 325px ≈ 117pt. 원본 비율 227×31 */
const WORDMARK_WIDTH = 117;
const WORDMARK_HEIGHT = (WORDMARK_WIDTH * 31) / 227;
/** 시안 프로필 사진 약 82px ≈ 30pt */
const AVATAR_SIZE = 30;
/** 종 위 새 알림 점 지름. 사용자가 준 인스타그램 캡처(3배, 폭 924px)에서 약 22px을 360pt 폭으로 옮긴 값 */
const DOT_SIZE = 8;
/** 헤더 높이. 목록이 이만큼 위를 비우고, 스크롤하면 이만큼 위로 밀려 숨는다 */
export const HOME_HEADER_HEIGHT = 56;

/** 홈 위쪽: TOOPLAY 로고, 내 프로필 사진, 알림. 종을 누르면 알림 화면을 열고, 안 읽은 알림이 있으면 종에 빨간 점을 찍는다. */
export function HomeHeader() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: me } = useMyProfile();
  const { data: hasUnread } = useHasUnreadNotifications();

  return (
    <View style={[styles.row, { backgroundColor: colors.surface }]}>
      <Image
        source={WORDMARK}
        style={{ width: WORDMARK_WIDTH, height: WORDMARK_HEIGHT }}
        contentFit="contain"
        accessibilityLabel={t('common.brandName')}
        accessible
      />
      <View style={styles.right}>
        <View
          accessible
          accessibilityLabel={t('home.myProfile')}
          style={[
            styles.avatar,
            { borderColor: colors.accent, backgroundColor: colors.surfaceSubtle },
          ]}
        >
          {me?.profileImage ? (
            <Image
              source={{ uri: me.profileImage }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          ) : (
            <Icon name="personFill" size={20} color={colors.textDisabled} />
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasUnread ? t('home.notificationsUnread') : t('home.notifications')}
          hitSlop={8}
          onPress={openNotifications}
        >
          <Icon name="notifications" size={26} color={colors.text} />
          {hasUnread ? (
            <View
              testID="notifications-dot"
              style={[styles.dot, { backgroundColor: colors.primary, borderColor: colors.surface }]}
            />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenMargin,
    height: HOME_HEADER_HEIGHT,
  },
  right: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  dot: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: DOT_SIZE + 2,
    height: DOT_SIZE + 2,
    borderRadius: (DOT_SIZE + 2) / 2,
    borderWidth: 1,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
