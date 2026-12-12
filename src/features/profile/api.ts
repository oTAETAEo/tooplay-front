import { api } from '@/shared/api/client';

import type { ProfileGridPage } from './types';

/** 3열 격자라 3의 배수로 받는다(API는 1~50) */
export const PROFILE_GRID_PAGE_SIZE = 30;

/** 내 프로필 격자. 글 하나에 한 줄이고, 커서는 받은 nextCursor를 그대로 넘긴다. */
export function getMyProfileGrid(cursor?: string) {
  return api.get<ProfileGridPage>('/api/v2/users/me/profile/gallery', {
    params: { cursor, size: PROFILE_GRID_PAGE_SIZE },
  });
}
