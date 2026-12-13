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
  /**
   * 조회수(`POST /api/v1/post/{postId}/view`로 올리는 값). 백엔드에 요청한 필드라(2026-12-13) 서버가 더하기 전에는
   * 오지 않는다. 없으면 칸에 조회수를 붙이지 않는다
   */
  viewCount?: number | null;
};

/** 프로필 아래 격자의 탭. 전체는 모든 글(3:4 칸), 쇽은 쇽에 올린 글만(9:16 칸) */
export type ProfileGridTab = 'all' | 'shok';

export type ProfileGridPage = {
  items: ProfileGridItem[];
  /** 서버가 만든 문자열. 해석하지 않고 그대로 넘긴다 */
  nextCursor: string | null;
  hasNext: boolean;
};

export type { ProfileScope, RelationshipStatus, UserProfile } from '@/shared/api/user';
