import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { ProfileScope } from '@/shared/api/user';
import { useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

// 크기는 사용자가 준 인스타그램 시안(3배 캡처, 폭 1275px)에서 재어 pt로 옮긴 값이다.
/** 자물쇠를 두른 동그라미 지름(시안 약 262px) */
const CIRCLE_SIZE = 88;
/** 동그라미 테두리 두께. 자물쇠(weight 200) 선 굵기에 맞춰 가늘게 둔다(사용자 요청, 2026-12-12) */
const CIRCLE_BORDER = 1;
/** 자물쇠 크기(시안 약 120px) */
const LOCK_SIZE = 40;

/** 제목과 안내를 따로 둔 공개 범위. PUBLIC은 잠기지 않으니 없고, 잠기면 기본 제목만 보인다 */
type LockedScope = Exclude<ProfileScope, 'PUBLIC'>;
const hasOwnCopy = (scope: ProfileScope): scope is LockedScope => scope !== 'PUBLIC';

type PrivateProfileNoticeProps = {
  /** 그 회원의 프로필 공개 범위 */
  scope: ProfileScope;
};

/**
 * 남의 프로필 아래를 볼 수 없을 때(canViewProfileContents false) 격자 자리에 두는 잠긴 화면
 * (docs/superpowers/specs/2026-12-12-private-profile-lock-design.md).
 */
export function PrivateProfileNotice({ scope }: PrivateProfileNoticeProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout } = useTheme();

  return (
    <View style={[styles.box, { paddingHorizontal: layout.screenMargin }]}>
      <View
        testID="private-profile-lock"
        style={[styles.circle, { borderColor: colors.text, marginBottom: spacing.lg }]}
      >
        <Icon name="lock" size={LOCK_SIZE} color={colors.text} />
      </View>
      <AppText variant="l" style={styles.center}>
        {hasOwnCopy(scope) ? t(`profile.locked.${scope}.title`) : t('profile.locked.title')}
      </AppText>
      {hasOwnCopy(scope) ? (
        <AppText variant="xs" tone="secondary" style={[styles.center, { marginTop: spacing.sm }]}>
          {t(`profile.locked.${scope}.guide`)}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center' },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    borderWidth: CIRCLE_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
