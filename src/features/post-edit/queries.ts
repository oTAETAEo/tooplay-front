import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notifyPostEdited } from '@/shared/api/post-edit-events';
import { trackPostProcessing } from '@/shared/api/post-processing';
import { uploadFileToUrl } from '@/shared/api/upload';

import { getPostEdit, getPostWorkout, requestMediaUploadUrls, savePostEdit } from './api';
import { toEditRequest, type PostEditFormValues } from './edit-form';
import { getLibraryAlbums, getLibraryPage, subscribeLibraryChanges } from './media-library';
import type { EditMediaItem, MediaUploadSlot } from './types';

export const postEditKeys = {
  all: ['postEdit'] as const,
  edit: (postId: number) => [...postEditKeys.all, postId] as const,
  /** 기기 사진 보관함(고르기 화면). 서버 데이터가 아니지만 페이지 읽기와 다시 읽기를 같은 방식으로 한다 */
  library: () => [...postEditKeys.all, 'library'] as const,
  libraryAssets: (albumId: string | null) =>
    [...postEditKeys.library(), 'assets', albumId ?? 'recent'] as const,
  libraryAlbums: () => [...postEditKeys.library(), 'albums'] as const,
  workout: (postId: number) => [...postEditKeys.all, postId, 'workout'] as const,
  /** 사진 편집기 작업본(바로 선 방향, 긴 변 2160 JPEG). 파일 경로별 */
  workingImage: (uri: string) => [...postEditKeys.all, 'workingImage', uri] as const,
};

/**
 * 고르기 화면 격자: 최신순 60개씩. 보관함은 열 때마다 바뀌었을 수 있으니 닫으면 버린다(gcTime 0).
 * enabled는 권한을 받은 뒤에만 켠다.
 */
export function useLibraryAssets(albumId: string | null, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: postEditKeys.libraryAssets(albumId),
    queryFn: ({ pageParam }) => getLibraryPage(albumId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasNextPage ? last.endCursor : undefined),
    enabled,
    gcTime: 0,
  });
}

export function useLibraryAlbums(enabled: boolean) {
  return useQuery({
    queryKey: postEditKeys.libraryAlbums(),
    queryFn: getLibraryAlbums,
    enabled,
    gcTime: 0,
  });
}

/** 고르기 화면이 열려 있는 동안 보관함이 바뀌면(사진 추가, 보여 줄 사진 다시 고름) 다시 읽는다 */
export function useLibraryChangeRefresh(enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    return subscribeLibraryChanges(() => {
      queryClient.invalidateQueries({ queryKey: postEditKeys.library() });
    });
  }, [enabled, queryClient]);
}

/** 수정할 글의 지금 값. 다른 기기에서 고쳤을 수 있으니 열 때마다 새로 받는다 */
export function usePostEdit(postId: number) {
  return useQuery({
    queryKey: postEditKeys.edit(postId),
    queryFn: () => getPostEdit(postId),
    gcTime: 0,
  });
}

/** 운동 기록 스티커에 쓸 글의 기록. 편집 화면이 열려 있을 때만 받는다 */
export function usePostWorkout(postId: number, enabled: boolean) {
  return useQuery({
    queryKey: postEditKeys.workout(postId),
    queryFn: () => getPostWorkout(postId),
    enabled,
  });
}

type NewMedia = Extract<EditMediaItem, { kind: 'new' }>;

function toUploadSlot(media: NewMedia): MediaUploadSlot {
  const file = {
    fileName: media.fileName,
    contentType: media.contentType,
    contentLength: media.contentLength,
  };
  return media.type === 'PHOTO'
    ? { slotId: media.key, type: media.type, file }
    : { slotId: media.key, type: media.type, video: file };
}

/** 새 미디어를 presigned 주소로 올리고 slotId(= key)별 tmpUrl을 돌려준다 */
async function uploadNewMedia(media: NewMedia[]): Promise<Record<string, string>> {
  if (media.length === 0) return {};
  const { media: urls } = await requestMediaUploadUrls(media.map(toUploadSlot));
  const tmpUrls: Record<string, string> = {};
  await Promise.all(
    media.map(async (item) => {
      const slot = urls.find((url) => url.slotId === item.key);
      const target = slot?.file ?? slot?.video;
      if (!target) throw new Error(`No presigned URL for media slot ${item.key}`);
      await uploadFileToUrl(target.presignedUrl, { uri: item.uri, contentType: item.contentType });
      tmpUrls[item.key] = target.tmpUrl;
    }),
  );
  return tmpUrls;
}

/**
 * 저장: 새 미디어를 먼저 올리고(하나라도 실패하면 저장하지 않는다) 수정 요청을 보낸다.
 * 새 미디어가 있으면 서버가 처리하는 동안 글이 PROCESSING이라, 처리 중으로 기억해 두고
 * 끝나면 목록이 다시 받는다(shared/api/post-processing). 없으면 바로 글이 바뀌었다고 알린다.
 */
export function useSavePostEdit(postId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (form: PostEditFormValues) => {
      const newMedia = form.media.filter((item): item is NewMedia => item.kind === 'new');
      const tmpUrls = await uploadNewMedia(newMedia);
      await savePostEdit(postId, toEditRequest(form, tmpUrls));
      return { hasNewMedia: newMedia.length > 0 };
    },
    onSuccess: ({ hasNewMedia }) => {
      queryClient.removeQueries({ queryKey: postEditKeys.edit(postId) });
      if (hasNewMedia) trackPostProcessing(postId);
      else notifyPostEdited(postId);
    },
  });
}
