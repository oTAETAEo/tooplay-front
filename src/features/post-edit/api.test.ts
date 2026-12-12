import { api } from '@/shared/api/client';

import { getPostEdit, getPostWorkout, requestMediaUploadUrls, savePostEdit } from './api';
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

describe('스티커용 운동 기록', () => {
  const detail = (activity: unknown) => ({ activity });

  test('상세 API의 기록 네 값과 경로를 꺼낸다', async () => {
    mockApi.get.mockResolvedValueOnce(
      detail({
        type: 'Running',
        stats: [
          { key: 'distance', label: '거리', value: 10.2, unit: 'km' },
          { key: 'moving_time', label: '운동시간', value: 3000, unit: null },
          { key: 'elev_gain', label: '고도', value: 50, unit: 'm' },
          { key: 'avg_pace', label: '평균 페이스', value: 4.9, unit: '/km' },
          { key: 'calories', label: '칼로리', value: 600, unit: 'Cal' },
        ],
        map: { encoded_polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@', start: null, end: null },
      }),
    );

    const workout = await getPostWorkout(7);

    expect(mockApi.get).toHaveBeenCalledWith('/api/v1/post/7/detail');
    expect(workout).toEqual({
      type: 'Running',
      distanceKm: 10.2,
      movingTimeSec: 3000,
      elevGainM: 50,
      avgPaceMinPerKm: 4.9,
      route: [
        { lat: 38.5, lng: -120.2 },
        { lat: 40.7, lng: -120.95 },
        { lat: 43.252, lng: -126.453 },
      ],
    });
  });

  test('activity가 없으면 모두 null', async () => {
    mockApi.get.mockResolvedValueOnce(detail(null));

    expect(await getPostWorkout(7)).toEqual({
      type: null,
      distanceKm: null,
      movingTimeSec: null,
      elevGainM: null,
      avgPaceMinPerKm: null,
      route: null,
    });
  });

  test('경로 점이 2개보다 적으면 경로는 null', async () => {
    mockApi.get.mockResolvedValueOnce(
      detail({ type: 'Cycling', stats: [], map: { encoded_polyline: '_p~iF~ps|U' } }),
    );

    expect((await getPostWorkout(7)).route).toBeNull();
  });
});
