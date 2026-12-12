import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getErrorMessage } from '@/shared/i18n';
import { useToast } from '@/shared/ui';

import { ProfileView } from './components/profile-view';
import { isFollowing, useToggleUserFollow, useUserProfile, useUserProfileGrid } from './queries';
import type { RelationshipStatus } from './types';

type UserProfileScreenProps = {
  userId: number;
  onBack: () => void;
};

/** 팔로우 버튼 문구. 그쪽만 나를 팔로우하면 맞팔로우, 팔로우 중(친구 포함)이면 팔로잉 */
function followLabelKey(status: RelationshipStatus) {
  if (isFollowing(status)) return 'profile.following';
  return status === 'FOLLOWER' ? 'profile.followBack' : 'profile.follow';
}

/**
 * 남의 프로필(docs/superpowers/specs/2026-12-12-user-profile-design.md).
 * 글 작성자를 눌러 탭 위에 쌓아 연다. 내 프로필과 같은 틀이고, 편집 버튼 자리에 팔로우 버튼을 둔다.
 */
export function UserProfileScreen({ userId, onBack }: UserProfileScreenProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const profile = useUserProfile(userId);
  const canView = profile.data?.canViewProfileContents ?? false;
  const grid = useUserProfileGrid(userId, canView);
  const toggleFollow = useToggleUserFollow(userId, {
    onError: (error) => toast.show(getErrorMessage(error)),
  });

  const status = profile.data?.relationshipStatus ?? 'NONE';
  const following = isFollowing(status);

  return (
    <ProfileView
      profile={profile}
      grid={grid}
      lockedScope={profile.data && !canView ? profile.data.profileScope : undefined}
      action={
        // 비공개 계정은 새로 팔로우할 수 없게 버튼을 숨긴다. 이미 팔로우 중이면 끊을 수 있게 둔다(ADR-0012)
        profile.data?.profileScope === 'PRIVATE' && !following
          ? undefined
          : {
              label: t(followLabelKey(status)),
              tone: following ? 'secondary' : 'primary',
              onPress: () => toggleFollow.mutate(!following),
            }
      }
      // 볼 수 없는 계정은 목록도 볼 수 없다(인스타그램 비공개 계정처럼 숫자를 누를 수 없다)
      onStatPress={
        canView
          ? (tab) =>
              router.push({
                pathname: '/user/[userId]/follows',
                params: { userId: String(userId), tab },
              })
          : undefined
      }
      onBack={onBack}
    />
  );
}
