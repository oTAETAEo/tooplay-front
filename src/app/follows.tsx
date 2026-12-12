import { router, useLocalSearchParams } from 'expo-router';

import { FollowsScreen } from '@/features/follows/follows-screen';
import { toFollowTab } from '@/features/follows/types';

/** 프로필의 팔로워·팔로잉·친구 숫자로 여는 목록. `?tab=followers|followings|friends` */
export default function FollowsRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <FollowsScreen initialTab={toFollowTab(tab)} onBack={() => router.back()} />;
}
