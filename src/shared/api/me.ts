import { useQuery } from '@tanstack/react-query';

import { api } from './client';

/** GET /api/v1/users/me(UserDetailResponse). 홈 머리, 댓글 입력창, 프로필 탭이 함께 쓴다. */
export type MyProfile = {
  nickName: string;
  statusMsg: string | null;
  profileImage: string | null;
  followerCount: number;
  followingCount: number;
  friendCount: number;
  /** 갤러리의 사진·영상 개수(글 수가 아니다) */
  galleryCount: number;
  /** 운동 기록 수 */
  activityCount: number;
};

export function getMyProfile() {
  return api.get<MyProfile>('/api/v1/users/me');
}

export const meKeys = {
  me: () => ['me'] as const,
};

export function useMyProfile() {
  return useQuery({ queryKey: meKeys.me(), queryFn: getMyProfile });
}
