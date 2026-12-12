import { router } from 'expo-router';

import { RecentSearchesScreen } from '@/features/search/recent-searches-screen';

/** 검색 탭의 "모두 보기"로 여는 최근 검색 전체 목록 */
export default function RecentSearchesRoute() {
  return <RecentSearchesScreen onBack={() => router.back()} />;
}
