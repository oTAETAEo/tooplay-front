import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { ProfileScope } from '@/shared/api/user';
import { useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

// 크기는 사용자가 준 인스타그램 시안(3배 캡처, 폭 1275px)에서 재어 pt로 옮긴 값이다.
/** 자물쇠를 두른 동그라미 지름(시안 약 262px) */
const CIRCLE_SIZE = 88;
/** 동그라미 테두리 두께(시안 약 6px) */
const CIRCLE_BORDER = 2;
/** 자물쇠 크기(시안 약 120px) */
const LOCK_SIZE = 40;

/** 왜 잠겼는지 알려 주는 안내가 있는 공개 범위. PUBLIC은 잠기지 않으니 없다 */
type GuideScope = Exclude<ProfileScope, 'PUBLIC'>;
const hasGuide = (scope: ProfileScope): scope is GuideScope => scope !== 'PUBLIC';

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
      <AppText variant="xl" style={styles.center}>
        {t('profile.locked.title')}
      </AppText>
      {hasGuide(scope) ? (
        <AppText variant="s" tone="secondary" style={[styles.center, { marginTop: spacing.sm }]}>
          {t(`profile.locked.guide.${scope}`)}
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
