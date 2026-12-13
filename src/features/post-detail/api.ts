import { api } from '@/shared/api/client';

import type { PostDetailResponse } from './types';

export function getPostDetail(postId: number) {
  return api.get<PostDetailResponse>(`/api/v1/post/${postId}/detail`);
}
