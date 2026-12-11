import type { LatLng } from '@/shared/lib/polyline';

/** 백엔드 `GET /api/v1/post/{postId}/detail`의 `activity`. 필드 이름이 snake_case와 camelCase가 섞여 있어 그대로 받는다. */
export type GraphPoint = { t: number; v: number | null };

export type GraphChannel = {
  unit: string;
  xAxisUnit: 'sec' | 'm' | null;
  avg: number | null;
  max: number | null;
  graph: GraphPoint[];
};

export type ElevationChannel = {
  unit: string;
  xAxisUnit: 'sec' | 'm' | null;
  total_gain: number | null;
  max: number | null;
  graph: GraphPoint[];
};

export type StatItem = { key: string; label: string; value: number | null; unit: string | null };

export type DetailMedia = {
  type: 'PHOTO' | 'VIDEO';
  url: string;
  thumbnail_url: string | null;
  order: number | null;
};

export type PostDetail = {
  id: number;
  map: { encoded_polyline: string | null; start: LatLng | null; end: LatLng | null } | null;
  images: DetailMedia[];
  author: { id: number; nickname: string | null; profile_image_url: string | null } | null;
  location: string | null;
  created_at: string;
  title: string | null;
  content: string | null;
  stats: StatItem[];
  type: 'Cycling' | 'Running' | null;
  device: { name: string | null } | null;
  dataSource: { provider: string | null; deviceName: string | null } | null;
  social: {
    likeCount: number;
    commentCount: number;
    isLiked: boolean;
    isFollowing: boolean;
    url: string | null;
  } | null;
  power: GraphChannel | null;
  heart_rate: GraphChannel | null;
  speed: GraphChannel | null;
  cadence: GraphChannel | null;
  pace: GraphChannel | null;
  elevation: ElevationChannel | null;
};

export type PostDetailResponse = { activity: PostDetail | null };

export type ChannelKey = 'power' | 'heartRate' | 'speed' | 'pace' | 'cadence' | 'elevation';
