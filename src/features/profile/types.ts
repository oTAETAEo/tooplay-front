import type { MyProfile } from '@/shared/api/me';

export type MediaContentType = 'PHOTO' | 'VIDEO';

/**
 * 프로필 격자의 한 칸(GET /api/v2/users/me/profile/gallery). 글 하나가 한 줄이다.
 * 남의 격자(/api/v2/users/{userId}/profile/gallery)도 같은 모양으로 받는다.
 */
export type ProfileGridItem = {
  postId: number;
  /** 썸네일이 없을 때 칸에 대신 보이는 제목 */
  title: string | null;
  /** 대표 미디어(정렬 순서 첫 번째)의 썸네일. 처리 중이면 null */
  thumbnail: string | null;
  contentType: MediaContentType | null;
  /** 사진과 영상을 합친 개수 */
  mediaCount: number;
  /** 지금 쇽에 등록된 글인지 */
  isShok: boolean;
};

export type ProfileGridPage = {
  items: ProfileGridItem[];
  /** 서버가 만든 문자열. 해석하지 않고 그대로 넘긴다 */
  nextCursor: string | null;
  hasNext: boolean;
};

export type { ProfileScope, RelationshipStatus, UserProfile } from '@/shared/api/user';
