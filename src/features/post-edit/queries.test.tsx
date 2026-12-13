import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';
import { subscribePostEdits } from '@/shared/api/post-edit-events';
import { untrackPostProcessing, usePostsInProcessing } from '@/shared/api/post-processing';
import { uploadFileToUrl } from '@/shared/api/upload';

import { getPostEdit, getPostWorkout, requestMediaUploadUrls, savePostEdit } from './api';
import { postEditFormSchema, type PostEditFormInput } from './edit-form';
import { usePostEdit, usePostWorkout, useSavePostEdit } from './queries';

jest.mock('./api', () => ({
  getPostEdit: jest.fn(),
  getPostWorkout: jest.fn(),
  savePostEdit: jest.fn(),
  requestMediaUploadUrls: jest.fn(),
}));
jest.mock('@/shared/api/upload', () => ({ uploadFileToUrl: jest.fn() }));

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
});
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const graph = { gps: true, power: false, pace: true, heartRate: true, speed: true, cadence: true };
const form = (media: PostEditFormInput['media']) =>
  postEditFormSchema.parse({
    title: '제목',
    content: '',
    tags: [],
    media,
    shokVisibility: false,
    activityScope: 'FRIEND',
    graphVisibility: graph,
    tagDraft: '',
  });
const existing = {
  kind: 'existing' as const,
  key: 'media-10',
  id: 10,
  type: 'PHOTO' as const,
  previewUri: null,
};
const newVideo = {
  kind: 'new' as const,
  key: 'new-1',
  type: 'VIDEO' as const,
  uri: 'file:///v.mov',
  fileName: 'v.mov',
  contentType: 'video/quicktime',
  contentLength: 99,
};

let edited: jest.Mock;
let unsubscribe: () => void;
beforeEach(() => {
  jest.clearAllMocks();
  edited = jest.fn();
  unsubscribe = subscribePostEdits(edited);
});
afterEach(() => {
  unsubscribe();
  untrackPostProcessing(7);
  client.clear();
});

describe('usePostEdit', () => {
  test('수정 정보를 받는다', async () => {
    jest.mocked(getPostEdit).mockResolvedValueOnce({ title: '제목' } as never);

    const { result } = await renderHook(() => usePostEdit(7), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.data).toEqual({ title: '제목' }));
    expect(getPostEdit).toHaveBeenCalledWith(7);
  });
});

describe('usePostWorkout', () => {
  test('켜면 글의 운동 기록을 받는다', async () => {
    jest.mocked(getPostWorkout).mockResolvedValueOnce({ distanceKm: 3 } as never);

    const { result } = await renderHook(() => usePostWorkout(7, true), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.data).toEqual({ distanceKm: 3 }));
    expect(getPostWorkout).toHaveBeenCalledWith(7);
  });

  test('끄면 받지 않는다', async () => {
    await renderHook(() => usePostWorkout(8, false), { wrapper: Wrapper });

    expect(getPostWorkout).not.toHaveBeenCalledWith(8);
  });
});

describe('useSavePostEdit', () => {
  test('새 미디어가 없으면 올리지 않고 저장한 뒤 글이 바뀌었다고 바로 알린다', async () => {
    const { result } = await renderHook(() => useSavePostEdit(7), { wrapper: Wrapper });

    await act(() => result.current.mutateAsync(form([existing])));

    expect(requestMediaUploadUrls).not.toHaveBeenCalled();
    expect(savePostEdit).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ media: [{ id: 10, type: 'PHOTO' }] }),
    );
    expect(edited).toHaveBeenCalledWith(7);
  });

  test('새 미디어는 주소를 받아 올리고, 받은 tmpUrl로 저장한 뒤 처리 중으로 기억한다', async () => {
    jest.mocked(requestMediaUploadUrls).mockResolvedValueOnce({
      media: [
        {
          slotId: 'new-1',
          type: 'VIDEO',
          video: { presignedUrl: 'https://s3.test/put', tmpUrl: 'tmp/v.mov' },
        },
      ],
    });
    const { result } = await renderHook(
      () => ({ save: useSavePostEdit(7), processing: usePostsInProcessing() }),
      { wrapper: Wrapper },
    );

    await act(() => result.current.save.mutateAsync(form([newVideo, existing])));

    expect(requestMediaUploadUrls).toHaveBeenCalledWith([
      {
        slotId: 'new-1',
        type: 'VIDEO',
        video: { fileName: 'v.mov', contentType: 'video/quicktime', contentLength: 99 },
      },
    ]);
    expect(uploadFileToUrl).toHaveBeenCalledWith('https://s3.test/put', {
      uri: 'file:///v.mov',
      contentType: 'video/quicktime',
    });
    expect(savePostEdit).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        media: [
          { tmpUrl: 'tmp/v.mov', type: 'VIDEO' },
          { id: 10, type: 'PHOTO' },
        ],
      }),
    );
    expect(result.current.processing).toEqual([7]);
    expect(edited).not.toHaveBeenCalled();
  });

  test('올리기에 실패하면 저장하지 않고 에러를 그대로 던진다', async () => {
    jest.mocked(requestMediaUploadUrls).mockResolvedValueOnce({
      media: [{ slotId: 'new-1', type: 'VIDEO', video: { presignedUrl: 'u', tmpUrl: 't' } }],
    });
    const failure = new ApiError(403, 'UPLOAD_FAILED', 'PUT upload failed with 403');
    jest.mocked(uploadFileToUrl).mockRejectedValueOnce(failure);
    const { result } = await renderHook(() => useSavePostEdit(7), { wrapper: Wrapper });

    await expect(act(() => result.current.mutateAsync(form([newVideo])))).rejects.toBe(failure);

    expect(savePostEdit).not.toHaveBeenCalled();
    expect(edited).not.toHaveBeenCalled();
  });

  test('저장에 실패하면 알리지도 기억하지도 않는다', async () => {
    jest.mocked(savePostEdit).mockRejectedValueOnce(new ApiError(409, 'POST_034', 'processing'));
    const { result } = await renderHook(() => useSavePostEdit(7), { wrapper: Wrapper });

    await expect(act(() => result.current.mutateAsync(form([existing])))).rejects.toBeInstanceOf(
      ApiError,
    );

    expect(edited).not.toHaveBeenCalled();
  });
});
