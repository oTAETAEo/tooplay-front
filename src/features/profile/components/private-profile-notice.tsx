import { useTranslation } from 'react-i18next';

import type { ProfileScope } from '@/shared/api/user';

import { ProfileNotice } from './profile-notice';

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

  return (
    <ProfileNotice
      icon="lock"
      testID="private-profile-lock"
      title={hasOwnCopy(scope) ? t(`profile.locked.${scope}.title`) : t('profile.locked.title')}
      guide={hasOwnCopy(scope) ? t(`profile.locked.${scope}.guide`) : undefined}
    />
  );
}
