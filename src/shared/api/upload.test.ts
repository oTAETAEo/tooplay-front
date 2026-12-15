import { File, UploadType } from 'expo-file-system';

import { ApiError, CLIENT_ERROR_CODES } from './client';
import { readLocalFileSize, uploadFileToUrl } from './upload';

const mockUpload = jest.fn();
let mockSize: number | null = 3;
let mockSizeError: Error | null = null;

jest.mock('expo-file-system', () => ({
  UploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
  File: jest.fn().mockImplementation((uri: string) => ({
    uri,
    upload: mockUpload,
    get size() {
      if (mockSizeError) throw mockSizeError;
      return mockSize;
    },
  })),
}));

const file = {
  uri: 'file:///a.mp4',
  contentType: 'video/mp4',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSize = 3;
  mockSizeError = null;
});

describe('uploadFileToUrl', () => {
  it('파일을 JS 메모리에 읽지 않고 네이티브 스트리밍으로 PUT한다', async () => {
    mockUpload.mockResolvedValueOnce({ status: 200, body: '', headers: {} });
    const onProgress = jest.fn();
    const controller = new AbortController();

    await uploadFileToUrl('https://s3/put?sig=1', file, {
      onProgress,
      signal: controller.signal,
    });

    expect(File).toHaveBeenCalledWith('file:///a.mp4');
    expect(mockUpload).toHaveBeenCalledWith('https://s3/put?sig=1', {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { 'Content-Type': 'video/mp4' },
      sessionType: 'foreground',
      onProgress,
      signal: controller.signal,
    });
  });

  it('204처럼 본문 없는 2xx 응답도 성공으로 본다', async () => {
    mockUpload.mockResolvedValueOnce({ status: 204, body: '', headers: {} });

    await expect(uploadFileToUrl('https://s3/put', file)).resolves.toBeUndefined();
  });

  it('업로드 주소가 실패 상태를 돌려주면 ApiError(UPLOAD_FAILED)로 던진다', async () => {
    mockUpload.mockResolvedValueOnce({ status: 403, body: 'AccessDenied', headers: {} });

    await expect(uploadFileToUrl('https://s3/put', file)).rejects.toMatchObject({
      status: 403,
      code: CLIENT_ERROR_CODES.uploadFailed,
    });
  });

  it('네트워크나 파일 읽기에 실패하면 ApiError(NETWORK_ERROR)로 던진다', async () => {
    mockUpload.mockRejectedValueOnce(new Error('Unable to upload'));

    const error = await uploadFileToUrl('https://s3/put', file).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: CLIENT_ERROR_CODES.network });
  });

  it('요청을 취소(AbortError)했으면 ApiError로 감싸지 않고 그대로 던진다', async () => {
    const abortError = new Error('The operation was aborted.');
    abortError.name = 'AbortError';
    mockUpload.mockRejectedValueOnce(abortError);

    await expect(uploadFileToUrl('https://s3/put', file)).rejects.toBe(abortError);
  });
});

describe('readLocalFileSize', () => {
  it('파일 본문을 읽지 않고 파일 메타데이터에서 바이트 크기를 돌려준다', async () => {
    mockSize = 42_000_000;

    await expect(readLocalFileSize('file:///a.mp4')).resolves.toBe(42_000_000);
    expect(File).toHaveBeenCalledWith('file:///a.mp4');
  });

  it('파일이 없거나 크기를 알 수 없으면(0 또는 null) 에러를 던진다', async () => {
    mockSize = 0;
    await expect(readLocalFileSize('file:///empty.mp4')).rejects.toThrow();

    mockSize = null;
    await expect(readLocalFileSize('content://media/1')).rejects.toThrow();

    mockSizeError = new Error('File does not exist');
    await expect(readLocalFileSize('file:///missing.mp4')).rejects.toThrow('File does not exist');
  });
});
