import { useLocalSearchParams } from 'expo-router';

import { SearchScreen } from '@/features/search/search-screen';

export default function SearchRoute() {
  // 최근 검색 모두 보기에서 검색어 줄을 누르면 dismissTo로 keyword를 넘겨 돌아온다
  const { keyword } = useLocalSearchParams<{ keyword?: string }>();
  return <SearchScreen initialKeyword={keyword} />;
}
