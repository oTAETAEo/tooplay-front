import { api } from '@/shared/api/client';

/** 내 활성 글을 아카이브로 옮긴다. 이미 아카이브면 400 POST_024 */
export function archivePost(postId: number) {
  return api.post<void>(`/api/v1/post/${postId}/archive`);
}

/** 아카이브된 내 글을 실제로 지운다(204). 활성 글이면 400 POST_026이라 먼저 아카이브해야 한다 */
export function deletePost(postId: number) {
  return api.delete<void>(`/api/v1/post/${postId}`);
}
