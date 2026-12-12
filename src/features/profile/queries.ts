import { useInfiniteQuery } from '@tanstack/react-query';

import { getMyProfileGrid } from './api';

export const profileKeys = {
  all: ['profile'] as const,
  grid: () => [...profileKeys.all, 'grid'] as const,
};

/** 내 프로필 격자. 끝은 hasNext로 판단한다. */
export function useMyProfileGrid() {
  return useInfiniteQuery({
    queryKey: profileKeys.grid(),
    queryFn: ({ pageParam }) => getMyProfileGrid(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasNext && last.nextCursor ? last.nextCursor : undefined),
  });
}
