import { File, UploadType, type UploadProgress, type UploadResult } from 'expo-file-system';

import { ApiError, CLIENT_ERROR_CODES } from './client';

/** 기기에 있는 파일(앨범에서 고른 사진·영상 등) */
export type LocalFile = {
  uri: string;
  contentType: string;
};

export type UploadFileOptions = {
  onProgress?: (progress: UploadProgress) => void;
  signal?: AbortSignal;
};

/**
 * 서버가 내준 미리 서명된 주소(S3 presigned URL)로 기기 파일을 PUT한다.
 * 큰 동영상도 JS 메모리(Blob)에 올리지 않도록 네이티브 파일 스트리밍(iOS URLSession fromFile,
 * Android OkHttp InputStream)으로 바로 보낸다. 백엔드를 거치지 않으니 `api`(껍데기, 토큰 헤더)를 쓰지 않는다.
 *
 * iOS는 올린 직후 저장 API를 이어서 부르고 앱이 가진 사진 보관함·임시 파일 읽기 권한을 그대로 써야 해서
 * foreground 세션으로 보낸다(Android는 이 값을 무시한다).
 */
export async function uploadFileToUrl(
  url: string,
  file: LocalFile,
  options?: UploadFileOptions,
): Promise<void> {
  let response: UploadResult;
  try {
    response = await new File(file.uri).upload(url, {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { 'Content-Type': file.contentType },
      sessionType: 'foreground',
      onProgress: options?.onProgress,
      signal: options?.signal,
    });
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') throw cause;
    throw new ApiError(0, CLIENT_ERROR_CODES.network, 'PUT upload: network error');
  }
  if (response.status < 200 || response.status >= 300) {
    throw new ApiError(
      response.status,
      CLIENT_ERROR_CODES.uploadFailed,
      `PUT upload failed with ${response.status}`,
    );
  }
}

/**
 * 기기 파일의 바이트 크기. 앨범이 크기를 알려 주지 않을 때 파일 본문을 읽지 않고 메타데이터만 읽는다.
 * 파일이 없거나 크기를 알 수 없으면(Android의 null, 0 바이트) 에러를 던져 호출한 쪽이 크기 확인 실패로 다루게 한다.
 */
export async function readLocalFileSize(uri: string): Promise<number> {
  const size = (new File(uri) as { size: number | null }).size;
  if (typeof size !== 'number' || size <= 0) {
    throw new Error(`Could not read local file size: ${uri}`);
  }
  return size;
}
