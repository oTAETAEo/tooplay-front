import { useQuery } from '@tanstack/react-query';

import { api } from './client';

/** GET /api/v1/users/me 중 화면에서 쓰는 값. 홈 머리와 댓글 입력창이 함께 쓴다. */
export type MyProfile = {
  nickName: string;
  profileImage: string | null;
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
