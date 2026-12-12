import { api } from '@/shared/api/client';

import type { MediaUploadSlot, MediaUploadUrls, PostEditInfo, PostEditRequest } from './types';

export function getPostEdit(postId: number) {
  return api.get<PostEditInfo>(`/api/v1/post/${postId}/edit`);
}

export function savePostEdit(postId: number, body: PostEditRequest) {
  return api.post<void>(`/api/v1/post/${postId}/edit`, body);
}

/** 새 미디어를 올릴 주소. 4개까지, slotId로 응답과 짝을 맞춘다 */
export function requestMediaUploadUrls(media: MediaUploadSlot[]) {
  return api.post<MediaUploadUrls>('/api/v1/s3/presigned-upload-url', { media });
}
