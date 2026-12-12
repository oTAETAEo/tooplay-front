import type { LatLng } from '@/shared/lib/polyline';
import type { WorkoutStatsValues } from '@/shared/ui';

/** 백엔드 PostActivityShokResponse(GET /api/v1/post/shok). 객체마다 null일 수 있다. */
export type ShokMediaType = 'PHOTO' | 'VIDEO';

export type ShokPostMedia = {
  id: number;
  url: string;
  thumbnailUrl: string | null;
  type: ShokMediaType;
};

export type ShokPostSocial = {
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  /** 내가 작성자를 팔로우하는지 */
  isFollowing: boolean;
  /** 공유 링크 */
  url: string | null;
};

export type ShokPost = {
  id: number;
  /** UTC 시각(Instant) */
  createdAt: string;
  author: { userId: number; nickname: string | null; profile_image_url: string | null } | null;
  location: { address: string | null } | null;
  dataSource: { provider: string | null; deviceName: string | null } | null;
  /**
   * 운동 기록. 홈 피드 글과 같은 모양(PostStatsResponse, team-tooplay/backend#556에서 추가).
   * 배포 전 서버는 보내지 않아 선택 필드로 둔다. 없거나 값이 모두 null이면 기록 줄에서 빠진다
   */
  stats?: WorkoutStatsValues | null;
  activity: { title: string | null; body: string | null; tags: string[] } | null;
  media: ShokPostMedia[];
  map: { encodedPolyline: string | null; start: LatLng | null; end: LatLng | null } | null;
  social: ShokPostSocial | null;
};

/** 페이지 번호 방식(커서 아님) */
export type ShokFeedPage = {
  activitySimples: ShokPost[];
  page: number;
  size: number;
  hasNext: boolean;
};
