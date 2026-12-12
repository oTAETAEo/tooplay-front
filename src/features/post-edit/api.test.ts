import { api } from '@/shared/api/client';

import { getPostEdit, requestMediaUploadUrls, savePostEdit } from './api';
import type { PostEditRequest } from './types';

jest.mock('@/shared/api/client', () => ({ api: { get: jest.fn(), post: jest.fn() } }));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

describe('글 수정 API', () => {
  test('수정 정보는 GET /api/v1/post/{postId}/edit', async () => {
    await getPostEdit(3);

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/3/edit');
  });

  test('저장은 POST /api/v1/post/{postId}/edit에 본문을 보낸다', async () => {
    const body = { title: '제목' } as PostEditRequest;

    await savePostEdit(3, body);

    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/post/3/edit', body);
  });

  test('업로드 주소는 POST /api/v1/s3/presigned-upload-url에 media로 보낸다', async () => {
    const slot = {
      slotId: 'new-1',
      type: 'PHOTO' as const,
      file: { fileName: 'a.jpg', contentType: 'image/jpeg', contentLength: 10 },
    };

    await requestMediaUploadUrls([slot]);

    expect(mockApi.post).toHaveBeenCalledWith('/api/v1/s3/presigned-upload-url', {
      media: [slot],
    });
  });
});
