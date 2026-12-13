import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { Avatar, Icon, type IconName } from '@/shared/ui';

import type { NotificationKind } from '../presentation';

const APP_ICON = require('@/assets/images/icon.png');

/** 사진 지름. 사용자가 준 인스타그램 알림 캡처(3배, 폭 924px)에서 약 120px을 360pt 폭으로 옮긴 값 */
export const NOTIFICATION_AVATAR_SIZE = 44;
/** 종류 표시 원 지름과 그 안 아이콘. 알림 시안(360 폭)에서 잰 값 */
const BADGE_SIZE = 20;
const BADGE_ICON_SIZE = 12;
/** 종류 표시 테두리(사진과 떼어 보이게 줄 바탕색으로 두른다) */
const BADGE_BORDER = 2;
/** 내 운동 알림 원 안 기록 아이콘. 시안에서 원 지름의 약 0.45배 */
const MY_ACTIVITY_ICON_SIZE = 20;

type ColorName =
  'notificationLike' | 'notificationComment' | 'notificationFollow' | 'notificationActivity';

/** 프로필 사진 오른쪽 아래에 붙는 종류 표시. 시안의 좋아요 하트, 말풍선, 사람+, 달리기 */
const BADGES: Partial<Record<NotificationKind, { icon: IconName; token: ColorName }>> = {
  like: { icon: 'favoriteFill', token: 'notificationLike' },
  comment: { icon: 'chatFill', token: 'notificationComment' },
  follow: { icon: 'personAddFill', token: 'notificationFollow' },
  followerActivity: { icon: 'directionsRun', token: 'notificationActivity' },
};

type NotificationAvatarProps = {
  kind: NotificationKind;
  uri: string | null;
  /** 종류 표시 테두리 색. 줄 바탕(안 읽음 강조, 미는 중)과 같게 둘러야 사진과 떼어 보인다 */
  ringColor: string;
};

/**
 * 알림 줄 왼쪽 사진. 보낸 사람이 있으면 그 사람 사진에 종류 표시를 붙이고,
 * 내 운동은 옅은 원 안의 기록 아이콘(시안), 공지·이전 기록 불러오기는 앱 아이콘을 둔다.
 */
export function NotificationAvatar({ kind, uri, ringColor }: NotificationAvatarProps) {
  const { colors } = useTheme();
  const circle = {
    width: NOTIFICATION_AVATAR_SIZE,
    height: NOTIFICATION_AVATAR_SIZE,
    borderRadius: NOTIFICATION_AVATAR_SIZE / 2,
  };

  if (kind === 'myActivity') {
    return (
      <View style={[styles.center, circle, { backgroundColor: colors.primaryFaint }]}>
        <Icon name="records" size={MY_ACTIVITY_ICON_SIZE} color={colors.accent} />
      </View>
    );
  }
  if (kind === 'system') {
    return (
      <View style={[styles.center, circle, styles.clip, { backgroundColor: colors.surfaceSubtle }]}>
        <Image source={APP_ICON} style={StyleSheet.absoluteFill} contentFit="cover" />
      </View>
    );
  }

  const badge = BADGES[kind];
  return (
    <View style={circle}>
      <Avatar uri={uri} size={NOTIFICATION_AVATAR_SIZE} />
      {badge ? (
        <View
          style={[
            styles.badge,
            styles.center,
            { backgroundColor: colors[badge.token], borderColor: ringColor },
          ]}
        >
          <Icon name={badge.icon} size={BADGE_ICON_SIZE} color={colors.onPrimary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  badge: {
    position: 'absolute',
    right: -BADGE_BORDER - 2,
    bottom: -BADGE_BORDER - 2,
    width: BADGE_SIZE + BADGE_BORDER * 2,
    height: BADGE_SIZE + BADGE_BORDER * 2,
    borderRadius: (BADGE_SIZE + BADGE_BORDER * 2) / 2,
    borderWidth: BADGE_BORDER,
  },
});
