import { ApiError, CLIENT_ERROR_CODES } from './client';

/** 기기에 있는 파일(앨범에서 고른 사진 등) */
export type LocalFile = {
  uri: string;
  contentType: string;
};

/**
 * 서버가 내준 미리 서명된 주소(S3 presigned URL)로 기기 파일을 PUT한다.
 * 백엔드를 거치지 않으니 `api`(껍데기, 토큰 헤더)를 쓰지 않는다. 서명에 들어간 Content-Type을 그대로 보내고,
 * Content-Length는 본문(Blob) 크기로 fetch가 채운다.
 */
export async function uploadFileToUrl(url: string, file: LocalFile): Promise<void> {
  let response: Response;
  try {
    const body = await (await fetch(file.uri)).blob();
    response = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': file.contentType },
      body,
    });
  } catch {
    throw new ApiError(0, CLIENT_ERROR_CODES.network, 'PUT upload: network error');
  }
  if (!response.ok) {
    throw new ApiError(
      response.status,
      CLIENT_ERROR_CODES.uploadFailed,
      `PUT upload failed with ${response.status}`,
    );
  }
}

/** 기기 파일의 바이트 크기. 앨범이 크기를 알려 주지 않을 때 쓴다(파일을 한 번 읽는다) */
export async function readLocalFileSize(uri: string): Promise<number> {
  const blob = await (await fetch(uri)).blob();
  return blob.size;
}
