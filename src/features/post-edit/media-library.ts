import {
  addListener,
  getAlbumsAsync,
  getAssetInfoAsync,
  getAssetsAsync,
  getPermissionsAsync,
  presentPermissionsPickerAsync,
  requestPermissionsAsync,
  type PermissionResponse,
} from 'expo-media-library/legacy';

/*
 * 기기 사진 보관함 읽기(expo-media-library의 legacy API). SDK 58 문서상 새 클래스 API와 함께 쓸 수 있다.
 * 새 API는 칸마다 종류·길이를 따로 물어야 해서, 한 번에 60개씩 주는 getAssetsAsync를 격자에 쓴다.
 */

/** 격자에 한 번에 읽는 개수(4열 15줄) */
export const LIBRARY_PAGE_SIZE = 60;

/** 격자 한 칸. uri는 미리보기용이다(iOS는 ph://). 올릴 파일 경로는 resolveLibraryAsset으로 얻는다 */
export type LibraryAsset = {
  id: string;
  uri: string;
  type: 'image' | 'video';
  /** 영상 길이(초). 사진은 0 */
  duration: number;
  /** 찍은 시각(ms). 격자를 넘길 때 날짜를 띄운다 */
  creationTime: number;
};

export type LibraryPage = { assets: LibraryAsset[]; endCursor: string; hasNextPage: boolean };

export type LibraryAlbum = { id: string; title: string; count: number };

/** 올릴 파일. toPickedMedia가 형식과 크기를 확인한다. uri가 null이면 기기에서 파일을 꺼내지 못한 것이다 */
export type LibraryFile = { uri: string | null; fileName: string; type: 'image' | 'video' };

/** all: 전체, limited: 사용자가 고른 사진만, denied: 방금 거절, blocked: 다시 물을 수 없어 설정에서 켜야 함 */
export type LibraryAccess = 'all' | 'limited' | 'denied' | 'blocked';

const MEDIA_TYPES = ['photo', 'video'] as const;
/** 안드로이드 13 이상에서 사진·영상 권한만 묻는다(오디오는 묻지 않는다, app.json 플러그인과 같다) */
const GRANULAR = ['photo', 'video'] as const;

/** 최신순 한 페이지. albumId가 없으면 보관함 전체(최근 항목) */
export async function getLibraryPage(albumId: string | null, after?: string): Promise<LibraryPage> {
  const page = await getAssetsAsync({
    first: LIBRARY_PAGE_SIZE,
    after,
    album: albumId ?? undefined,
    mediaType: [...MEDIA_TYPES],
    sortBy: [['creationTime', false]],
  });
  return {
    assets: page.assets.map((asset) => ({
      id: asset.id,
      uri: asset.uri,
      type: asset.mediaType === 'video' ? 'video' : 'image',
      duration: asset.duration,
      creationTime: asset.creationTime,
    })),
    endCursor: page.endCursor,
    hasNextPage: page.hasNextPage,
  };
}

/** 사진·영상이 하나라도 있는 앨범(iOS는 즐겨찾기 같은 스마트 앨범 포함) */
export async function getLibraryAlbums(): Promise<LibraryAlbum[]> {
  const albums = await getAlbumsAsync({ includeSmartAlbums: true });
  return albums
    .filter((album) => album.assetCount > 0)
    .map((album) => ({ id: album.id, title: album.title, count: album.assetCount }));
}

/**
 * 고른 칸의 실제 파일. iCloud에만 있으면 내려받는다(시간이 걸릴 수 있다).
 * iOS는 localUri 뒤에 `#…`를 붙일 수 있어 뗀다. localUri가 없으면(내려받기 실패 등) uri는 null이다.
 */
export async function resolveLibraryAsset(asset: LibraryAsset): Promise<LibraryFile> {
  const info = await getAssetInfoAsync(asset.id, { shouldDownloadFromNetwork: true });
  const uri = info.localUri ? info.localUri.split('#')[0] : null;
  return { uri, fileName: info.filename, type: asset.type };
}

function toAccess(response: PermissionResponse): LibraryAccess | null {
  if (response.granted) return response.accessPrivileges === 'limited' ? 'limited' : 'all';
  return null;
}

/** 권한을 확인하고, 아직 묻지 않았으면 시스템 창으로 묻는다 */
export async function ensureLibraryAccess(): Promise<LibraryAccess> {
  const current = await getPermissionsAsync(false, [...GRANULAR]);
  const granted = toAccess(current);
  if (granted) return granted;
  if (!current.canAskAgain) return 'blocked';
  const asked = await requestPermissionsAsync(false, [...GRANULAR]);
  return toAccess(asked) ?? 'denied';
}

/** 일부만 허용한 사람이 보여 줄 사진을 더 고르는 시스템 창 */
export function openLibrarySelection() {
  return presentPermissionsPickerAsync([...MEDIA_TYPES]);
}

/** 보관함이 바뀌면(사진 추가, 보여 줄 사진 다시 고름) 부른다. 돌려준 함수를 부르면 그만 듣는다 */
export function subscribeLibraryChanges(listener: () => void): () => void {
  const subscription = addListener(listener);
  return () => subscription.remove();
}

/** 영상 칸 오른쪽 아래 길이(0:15, 12:03) */
export function formatClipDuration(seconds: number) {
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}
