import { api } from '@/shared/api/client';
import { decodePolyline } from '@/shared/lib/polyline';

import type {
  MediaUploadSlot,
  MediaUploadUrls,
  PostDetailForWorkout,
  PostEditInfo,
  PostEditRequest,
  PostWorkout,
} from './types';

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

/** 운동 기록 스티커에 쓸 이 글의 기록. 수정 API에는 기록이 없어 글 상세에서 읽는다 */
export async function getPostWorkout(postId: number): Promise<PostWorkout> {
  const { activity } = await api.get<PostDetailForWorkout>(`/api/v1/post/${postId}/detail`);
  const stat = (key: string) => activity?.stats.find((item) => item.key === key)?.value ?? null;
  const encoded = activity?.map?.encoded_polyline;
  const route = encoded ? decodePolyline(encoded) : [];
  return {
    type: activity?.type ?? null,
    distanceKm: stat('distance'),
    movingTimeSec: stat('moving_time'),
    elevGainM: stat('elev_gain'),
    avgPaceMinPerKm: stat('avg_pace'),
    route: route.length >= 2 ? route : null,
  };
}
