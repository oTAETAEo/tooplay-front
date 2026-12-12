import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useMyProfile } from '@/shared/api/me';
import { usePostsInProcessing } from '@/shared/api/post-processing';

import { ProfileView } from './components/profile-view';
import { useMyProfileGrid } from './queries';

type ProfileScreenProps = {
  /** 탭 위에 쌓아 연 화면이면 뒤로 가기(탭 화면은 없음) */
  onBack?: () => void;
};

/**
 * 내 프로필(docs/superpowers/specs/2026-12-12-my-profile-design.md).
 * 프로필 탭과, 내 글의 작성자를 눌러 탭 위에 쌓아 여는 화면(app/user/[userId].tsx)이 함께 쓴다.
 */
export function ProfileScreen({ onBack }: ProfileScreenProps) {
  const { t } = useTranslation();
  const profile = useMyProfile();
  const grid = useMyProfileGrid();
  const processingPostIds = usePostsInProcessing();

  return (
    <ProfileView
      profile={profile}
      grid={grid}
      action={{
        label: t('profile.editProfile'),
        tone: 'secondary',
        onPress: () => router.push('/profile-edit'),
      }}
      onStatPress={(tab) => router.push({ pathname: '/follows', params: { tab } })}
      onBack={onBack}
      processingPostIds={processingPostIds}
    />
  );
}
