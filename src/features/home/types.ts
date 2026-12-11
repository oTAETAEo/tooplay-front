import type { LatLng } from './map-image';

/** 백엔드 HomePostV2ItemResponse(GET /api/v2/post/home). 객체마다 null일 수 있다. */
export type MediaType = 'PHOTO' | 'VIDEO';

export type HomePostMedia = {
  id: number;
  url: string;
  thumbnailUrl: string | null;
  type: MediaType;
};

export type HomePostSocial = {
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  /** 공유 링크 */
  url: string | null;
};

export type HomePost = {
  id: number;
  /** UTC 시각(Instant) */
  createdAt: string;
  author: { userId: number; nickname: string | null; profile_image_url: string | null } | null;
  location: { address: string | null } | null;
  dataSource: { provider: string | null; deviceName: string | null } | null;
  activity: { title: string | null; body: string | null; tags: string[] } | null;
  media: HomePostMedia[];
  stats: { distanceKm: number | null; elevGainM: number | null; caloriesCal: number | null } | null;
  map: { encodedPolyline: string | null; start: LatLng | null; end: LatLng | null } | null;
  social: HomePostSocial | null;
};

/** 페이지 번호 방식(커서 아님) */
export type HomeFeedPage = {
  activitySimples: HomePost[];
  page: number;
  size: number;
  hasNext: boolean;
};

/** GET /api/v1/users/me 중 홈에서 쓰는 값 */
export type MyProfile = {
  nickName: string;
  profileImage: string | null;
};
