import { ApiError, CLIENT_ERROR_CODES } from './client';
import { readLocalFileSize, uploadFileToUrl } from './upload';

const file = {
  uri: 'file:///a.jpg',
  fileName: 'a.jpg',
  contentType: 'image/jpeg',
  contentLength: 3,
};

describe('uploadFileToUrl', () => {
  const blob = { size: 3 } as Blob;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock;
  });

  it('기기 파일을 읽어 받은 주소로 PUT한다(형식, 크기 헤더 포함)', async () => {
    fetchMock
      .mockResolvedValueOnce({ blob: () => Promise.resolve(blob) })
      .mockResolvedValueOnce({ ok: true, status: 200 });

    await uploadFileToUrl('https://s3/put?sig=1', file);

    expect(fetchMock).toHaveBeenNthCalledWith(1, 'file:///a.jpg');
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://s3/put?sig=1', {
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
      body: blob,
    });
  });

  it('업로드 주소가 실패를 돌려주면 ApiError(UPLOAD_FAILED)로 던진다', async () => {
    fetchMock
      .mockResolvedValueOnce({ blob: () => Promise.resolve(blob) })
      .mockResolvedValueOnce({ ok: false, status: 403 });

    await expect(uploadFileToUrl('https://s3/put', file)).rejects.toMatchObject({
      status: 403,
      code: CLIENT_ERROR_CODES.uploadFailed,
    });
  });

  it('네트워크에 닿지 못하면 ApiError(NETWORK_ERROR)로 던진다', async () => {
    fetchMock
      .mockResolvedValueOnce({ blob: () => Promise.resolve(blob) })
      .mockRejectedValueOnce(new TypeError('Network request failed'));

    const error = await uploadFileToUrl('https://s3/put', file).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: CLIENT_ERROR_CODES.network });
  });
});

describe('readLocalFileSize', () => {
  it('기기 파일을 읽어 바이트 크기를 돌려준다', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ blob: () => Promise.resolve({ size: 42 }) });
    globalThis.fetch = fetchMock;

    await expect(readLocalFileSize('file:///a.jpg')).resolves.toBe(42);
    expect(fetchMock).toHaveBeenCalledWith('file:///a.jpg');
  });
});
