import { router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getErrorMessage } from '@/shared/i18n';
import { useToast } from '@/shared/ui';

import { ProfileView } from './components/profile-view';
import {
  isFollowing,
  useToggleUserFollow,
  useUserProfile,
  useUserProfileGrid,
  useUserProfileShokGrid,
} from './queries';
import type { ProfileGridTab, RelationshipStatus } from './types';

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
  const [tab, setTab] = useState<ProfileGridTab>('all');
  const all = useUserProfileGrid(userId, canView);
  // 쇽 글이 있을 때만 탭을 그리므로, 볼 수 있으면 쇽 첫 페이지를 미리 받는다. 받는 중이거나 실패하면 탭을 그리지 않는다
  const shok = useUserProfileShokGrid(userId, canView);
  const hasShok = shok.data?.pages.some((page) => page.items.length > 0) ?? false;
  // 이 화면은 iOS 26의 화면 아무 데서나 오른쪽으로 밀어 뒤로 가기를 쓴다(app/_layout.tsx). 쇽 탭에서는 오른쪽으로 밀면
  // 전체 탭으로 가야 하니 그동안만 끈다. 왼쪽 가장자리에서 미는 뒤로 가기는 그대로 된다
  const navigation = useNavigation();
  const swipeBackEnabled = !hasShok || tab === 'all';
  useEffect(() => {
    navigation.setOptions({ fullScreenGestureEnabled: swipeBackEnabled });
  }, [navigation, swipeBackEnabled]);
  const toggleFollow = useToggleUserFollow(userId, {
    onError: (error) => toast.show(getErrorMessage(error)),
  });

  const status = profile.data?.relationshipStatus ?? 'NONE';
  const following = isFollowing(status);

  return (
    <ProfileView
      profile={profile}
      grids={{ all, shok }}
      tab={tab}
      onTabChange={setTab}
      showTabs={hasShok}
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
