import { api } from '@/shared/api/client';

import type { ProfileGridPage } from './types';

/** 남의 프로필 머리는 팔로우 목록도 써서 shared에 있다 */
export { getUserProfile } from '@/shared/api/user';

/** 3열 격자라 3의 배수로 받는다(API는 1~50) */
export const PROFILE_GRID_PAGE_SIZE = 30;

/** 내 프로필 격자. 글 하나에 한 줄이고, 커서는 받은 nextCursor를 그대로 넘긴다. */
export function getMyProfileGrid(cursor?: string) {
  return api.get<ProfileGridPage>('/api/v2/users/me/profile/gallery', {
    params: { cursor, size: PROFILE_GRID_PAGE_SIZE },
  });
}

/**
 * 남의 프로필 격자. 백엔드가 내 격자(v2)와 같은 모양으로 만들기로 한 경로다(2026-12-12).
 * 경로 이름은 앱에서 먼저 정했다. 백엔드 경로가 다르면 여기만 고친다.
 */
export function getUserProfileGrid(userId: number, cursor?: string) {
  return api.get<ProfileGridPage>(`/api/v2/users/${userId}/profile/gallery`, {
    params: { cursor, size: PROFILE_GRID_PAGE_SIZE },
  });
}
