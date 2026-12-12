import type { LatLng } from '@/shared/lib/polyline';

export type MediaType = 'PHOTO' | 'VIDEO';

export const ACTIVITY_SCOPES = ['PUBLIC', 'FOLLOWER', 'FRIEND', 'PRIVATE'] as const;
export type ActivityScope = (typeof ACTIVITY_SCOPES)[number];

/** 그래프 공개 설정. 6개 모두 보낸다(러닝은 power, 사이클링은 pace를 서버가 false로 저장한다) */
export type GraphVisibility = {
  gps: boolean;
  power: boolean;
  pace: boolean;
  heartRate: boolean;
  speed: boolean;
  cadence: boolean;
};

/** 화면에 보이는 순서 */
export const GRAPH_KEYS = ['gps', 'heartRate', 'speed', 'cadence', 'power', 'pace'] as const;
export type GraphKey = (typeof GRAPH_KEYS)[number];

/** 이미 올라가 있는 미디어 */
export type PostEditMedia = {
  id: number;
  url: string;
  thumbnailUrl: string | null;
  type: MediaType;
};

/** 백엔드 `GET /api/v1/post/{postId}/edit`. 내 글만 받는다(아니면 404 POST_002) */
export type PostEditInfo = {
  title: string | null;
  content: string | null;
  tags: string[];
  media: PostEditMedia[];
  shokVisibility: boolean;
  activityScope: ActivityScope;
  /** 종목(Running, Cycling 등). 고칠 수 없다 */
  activityType: string | null;
  graphVisibility: GraphVisibility;
};

/** 수정 요청의 미디어 한 칸. 원래 것은 id, 새것은 presigned 업로드로 받은 tmpUrl */
export type PostEditMediaRequest =
  { id: number; type: MediaType } | { tmpUrl: string; type: MediaType };

/** 백엔드 `POST /api/v1/post/{postId}/edit`. 미디어는 보낸 순서가 곧 순서다 */
export type PostEditRequest = {
  title: string;
  /** 비우면 null(공백만 보내면 400) */
  content: string | null;
  tags: string[];
  media: PostEditMediaRequest[];
  shokVisibility: boolean;
  activityScope: ActivityScope;
  graphVisibility: GraphVisibility;
};

/** 앨범에서 고른, 서버 조건을 통과한 파일 */
export type PickedMedia = {
  type: MediaType;
  uri: string;
  fileName: string;
  contentType: string;
  contentLength: number;
  /** 미디어 줄에 보일 그림. 앨범 칸의 주소(iOS ph://)라 영상도 첫 장면이 보인다 */
  previewUri?: string;
};

/** 폼의 미디어 한 칸. key는 목록 key이자 새 미디어 업로드의 slotId다 */
export type EditMediaItem =
  | { kind: 'existing'; key: string; id: number; type: MediaType; previewUri: string | null }
  | ({ kind: 'new'; key: string } & PickedMedia);

type UploadFile = { fileName: string; contentType: string; contentLength: number };

/** 백엔드 `POST /api/v1/s3/presigned-upload-url`의 한 칸. 사진은 file, 영상은 video만 */
export type MediaUploadSlot = {
  slotId: string;
  type: MediaType;
  file?: UploadFile;
  video?: UploadFile;
};

type PresignedFile = { presignedUrl: string; tmpUrl: string };

export type MediaUploadUrls = {
  media: { slotId: string; type: MediaType; file?: PresignedFile; video?: PresignedFile }[];
};

/** 사진 편집기의 운동 기록 스티커에 쓰는 이 글의 기록. 글 상세 API에서 필요한 값만 꺼낸다 */
export type PostWorkout = {
  type: 'Cycling' | 'Running' | null;
  distanceKm: number | null;
  movingTimeSec: number | null;
  elevGainM: number | null;
  avgPaceMinPerKm: number | null;
  /** 경로 점(2개 이상). 없으면 null */
  route: LatLng[] | null;
};

/** 백엔드 `GET /api/v1/post/{postId}/detail`에서 스티커에 쓰는 부분만 */
export type PostDetailForWorkout = {
  activity: {
    type: 'Cycling' | 'Running' | null;
    stats: { key: string; value: number | null }[];
    map: { encoded_polyline: string | null } | null;
  } | null;
};
