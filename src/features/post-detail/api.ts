import { api } from '@/shared/api/client';

import type { PostDetailResponse } from './types';

export function getPostDetail(postId: number) {
  return api.get<PostDetailResponse>(`/api/v1/post/${postId}/detail`);
}

/** 글을 열었다고 서버에 알린다. 본문 없이 응답한다. */
export function recordPostView(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/view`);
}

export function likePost(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/like`);
}

export function unlikePost(postId: number) {
  return api.delete<void>(`/api/v1/post/${postId}/like`);
}
