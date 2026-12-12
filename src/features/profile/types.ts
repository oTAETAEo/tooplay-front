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

/** 남의 프로필의 공개 범위 */
export type ProfileScope = 'PUBLIC' | 'FOLLOWER' | 'FRIEND' | 'PRIVATE';

/**
 * 나와 그 회원의 팔로우 관계. FOLLOWER는 그쪽만 나를 팔로우, FOLLOWING은 나만 그쪽을 팔로우, FRIEND는 서로 팔로우.
 * PENDING은 값 목록에만 있고 요청 API가 없어 쓰이지 않는다(오면 NONE처럼 보인다).
 */
export type RelationshipStatus = 'NONE' | 'FOLLOWER' | 'FOLLOWING' | 'PENDING' | 'FRIEND';

/** 남의 프로필 머리(GET /api/v1/users/{userId}). 숫자는 내 정보와 같고 관계와 공개 여부가 더 있다 */
export type UserProfile = MyProfile & {
  profileScope: ProfileScope;
  /** 내가 격자 같은 프로필 아래 내용을 볼 수 있는지 */
  canViewProfileContents: boolean;
  relationshipStatus: RelationshipStatus;
};
