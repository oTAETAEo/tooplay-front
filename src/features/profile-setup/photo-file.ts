import type { ImagePickerAsset } from 'expo-image-picker';

import type { PickedPhoto } from './types';

/** 서버 storage.s3.image-max-bytes(20MB) */
export const MAX_PROFILE_IMAGE_BYTES = 20 * 1024 * 1024;

/** 서버가 받는 확장자와 형식(S3ObjectType.PROFILE_IMAGE) */
const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
};

export type PhotoRejectReason = 'unsupportedType' | 'tooLarge' | 'unknownSize';

export type PickedPhotoResult =
  { ok: true; photo: PickedPhoto } | { ok: false; reason: PhotoRejectReason };

function lastPathSegment(uri: string) {
  return decodeURIComponent(uri.split('?')[0].split('/').pop() ?? '');
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

/**
 * 앨범에서 고른 사진을 업로드 요청에 맞게 바꾼다.
 * 자르기(allowsEditing)를 하면 실제 파일은 jpg인데 fileName은 원본(HEIC 등)으로 올 수 있어,
 * 둘의 확장자가 다르면 실제 파일 경로(uri)의 이름을 쓴다.
 */
export function toPickedPhoto(asset: ImagePickerAsset): PickedPhotoResult {
  const uriName = lastPathSegment(asset.uri);
  const original = asset.fileName ?? '';
  const sameExtension = extensionOf(original) === extensionOf(uriName);
  // 실제 파일 확장자를 모르거나 원본과 같으면 원본 이름을 쓴다(서버는 확장자만 본다)
  const fileName = original && (sameExtension || !extensionOf(uriName)) ? original : uriName;
  const contentType = CONTENT_TYPE_BY_EXTENSION[extensionOf(fileName)];

  if (!contentType) return { ok: false, reason: 'unsupportedType' };
  if (!asset.fileSize) return { ok: false, reason: 'unknownSize' };
  if (asset.fileSize > MAX_PROFILE_IMAGE_BYTES) return { ok: false, reason: 'tooLarge' };

  return {
    ok: true,
    photo: { uri: asset.uri, fileName, contentType, contentLength: asset.fileSize },
  };
}
