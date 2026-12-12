import { api } from './client';

type FollowListener = (userId: number, following: boolean) => void;
const followListeners = new Set<FollowListener>();

/**
 * 팔로우, 팔로우 취소가 성공할 때마다 부른다. 돌려준 함수를 부르면 그만 듣는다.
 * 다른 기능의 화면에서 바꾼 팔로우를 자기 캐시에 맞출 때 쓴다(쇽은 프로필 화면을 import하지 못한다).
 */
export function subscribeFollowChanges(listener: FollowListener): () => void {
  followListeners.add(listener);
  return () => {
    followListeners.delete(listener);
  };
}

function notifyFollowChange(userId: number, following: boolean) {
  followListeners.forEach((listener) => listener(userId, following));
}

/**
 * 회원 팔로우. 쇽, 프로필, 팔로우 목록이 함께 쓴다. 백엔드는 팔로우한 사람의 id를 돌려준다.
 * 성공하면 subscribeFollowChanges로 알린다.
 */
export async function followUser(userId: number) {
  const result = await api.post<{ targetUserId: number }>(`/api/v1/users/${userId}/follow`);
  notifyFollowChange(userId, true);
  return result;
}

export async function unfollowUser(userId: number) {
  const result = await api.delete<{ targetUserId: number }>(`/api/v1/users/${userId}/unfollow`);
  notifyFollowChange(userId, false);
  return result;
}

/**
 * 팔로우 목록(features/follows) 쿼리 키의 뿌리. 프로필에서 팔로우를 바꾸면 이 키로 목록을 다시 받게 한다.
 * 목록에서 연 프로필이면 돌아갔을 때 목록이 맞는다(기능끼리는 서로의 쿼리 키를 import하지 못한다).
 */
export const followListKeys = {
  all: ['follows'] as const,
};
