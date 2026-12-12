import type { PickedMedia } from './types';

/** 한 글에 넣을 수 있는 사진·영상 수(PostEditRequest.media maxItems) */
export const MAX_POST_MEDIA = 4;
/** 서버 최대 크기. presign 요청에 넘는 크기를 보내 G001 maxBytes로 확인했다(2026-12-13) */
export const MAX_POST_PHOTO_BYTES = 20 * 1024 * 1024;
export const MAX_POST_VIDEO_BYTES = 50 * 1024 * 1024;

/** 서버가 받는 확장자와 형식(presigned-upload-url 명세) */
const PHOTO_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
};
const VIDEO_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
};

export type MediaRejectReason = 'unsupportedType' | 'tooLarge' | 'unknownSize';

export type PickedMediaResult =
  { ok: true; media: PickedMedia } | { ok: false; reason: MediaRejectReason };

/** 확인할 파일. 앨범에서 고른 칸을 실제 파일로 바꾼 값이다 */
export type MediaFileInput = {
  uri: string;
  fileName?: string | null;
  type: 'image' | 'video';
  fileSize?: number;
};

function lastPathSegment(uri: string) {
  return decodeURIComponent(uri.split('?')[0].split('/').pop() ?? '');
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

/**
 * 앨범에서 고른 파일을 업로드 요청에 맞게 바꾼다.
 * 파일 이름과 실제 파일 경로(uri)의 확장자가 다르면(고친 사진은 원본 이름이 HEIC인데 파일은 JPEG일 수 있다)
 * 실제 경로의 이름을 쓴다(프로필 사진과 같은 방식).
 */
export function toPickedMedia(asset: MediaFileInput): PickedMediaResult {
  const uriName = lastPathSegment(asset.uri);
  const original = asset.fileName ?? '';
  const sameExtension = extensionOf(original) === extensionOf(uriName);
  const fileName = original && (sameExtension || !extensionOf(uriName)) ? original : uriName;

  const isVideo = asset.type === 'video';
  const contentType = (isVideo ? VIDEO_TYPES : PHOTO_TYPES)[extensionOf(fileName)];
  if (!contentType) return { ok: false, reason: 'unsupportedType' };
  if (!asset.fileSize) return { ok: false, reason: 'unknownSize' };
  const maxBytes = isVideo ? MAX_POST_VIDEO_BYTES : MAX_POST_PHOTO_BYTES;
  if (asset.fileSize > maxBytes) return { ok: false, reason: 'tooLarge' };

  return {
    ok: true,
    media: {
      type: isVideo ? 'VIDEO' : 'PHOTO',
      uri: asset.uri,
      fileName,
      contentType,
      contentLength: asset.fileSize,
    },
  };
}
