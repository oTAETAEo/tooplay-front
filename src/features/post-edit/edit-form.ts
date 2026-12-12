import { z } from 'zod';

import { MAX_POST_MEDIA } from './media-file';
import {
  ACTIVITY_SCOPES,
  type EditMediaItem,
  type PostEditInfo,
  type PostEditMediaRequest,
  type PostEditRequest,
} from './types';

/** 백엔드 PostEditRequest 제한(명세: 제목 2자 이상, 본문 2000자, 태그 10개) */
export const TITLE_MIN_LENGTH = 2;
export const CONTENT_MAX_LENGTH = 2000;
export const MAX_TAGS = 10;

/**
 * 글 수정 폼. 에러 message는 문구 키(`postEdit.errors.<message>`)다.
 * 제목은 앞뒤 공백을 뺀 값으로 검사하고 보낸다.
 */
export const postEditFormSchema = z
  .object({
    title: z.string().trim().min(TITLE_MIN_LENGTH, 'titleTooShort'),
    content: z.string().max(CONTENT_MAX_LENGTH, 'contentTooLong'),
    tags: z.array(z.string()).max(MAX_TAGS, 'tooManyTags'),
    media: z.array(z.custom<EditMediaItem>()).max(MAX_POST_MEDIA, 'tooManyMedia'),
    shokVisibility: z.boolean(),
    activityScope: z.enum(ACTIVITY_SCOPES),
    graphVisibility: z.object({
      gps: z.boolean(),
      power: z.boolean(),
      pace: z.boolean(),
      heartRate: z.boolean(),
      speed: z.boolean(),
      cadence: z.boolean(),
    }),
  })
  // 서버도 막는다(400 POST_023). 화면은 마지막 미디어를 빼면 쇽을 끄므로 보통은 여기까지 오지 않는다
  .refine((form) => !form.shokVisibility || form.media.length > 0, {
    path: ['shokVisibility'],
    message: 'shokNeedsMedia',
  });

export type PostEditFormInput = z.input<typeof postEditFormSchema>;
export type PostEditFormValues = z.output<typeof postEditFormSchema>;

export function toEditFormValues(info: PostEditInfo): PostEditFormInput {
  return {
    title: info.title ?? '',
    content: info.content ?? '',
    tags: info.tags,
    media: info.media.map((media) => ({
      kind: 'existing',
      key: `media-${media.id}`,
      id: media.id,
      type: media.type,
      previewUri: media.thumbnailUrl,
    })),
    shokVisibility: info.shokVisibility,
    activityScope: info.activityScope,
    graphVisibility: info.graphVisibility,
  };
}

/**
 * 폼 값을 수정 요청으로 바꾼다. 새 미디어는 먼저 올려서 받은 tmpUrl(slotId = key)을 넘긴다.
 * 본문을 비우면 null로 보낸다(공백만 보내면 서버가 400을 준다).
 */
export function toEditRequest(
  form: PostEditFormValues,
  uploadedTmpUrls: Record<string, string>,
): PostEditRequest {
  const media = form.media.map((item): PostEditMediaRequest => {
    if (item.kind === 'existing') return { id: item.id, type: item.type };
    const tmpUrl = uploadedTmpUrls[item.key];
    if (!tmpUrl) throw new Error(`No uploaded tmpUrl for media slot ${item.key}`);
    return { tmpUrl, type: item.type };
  });
  return {
    title: form.title,
    content: form.content.trim() ? form.content : null,
    tags: form.tags,
    media,
    shokVisibility: form.shokVisibility,
    // 쇽에 올리면 서버가 전체 공개로 바꾼다. 화면도 전체 공개로 고정해 보이므로 같은 값을 보낸다
    activityScope: form.shokVisibility ? 'PUBLIC' : form.activityScope,
    graphVisibility: form.graphVisibility,
  };
}

/** 입력한 태그를 저장 모양(`#라이딩`)으로 바꾼다. 공백은 빼고 #는 앞에 하나만. 남는 글자가 없으면 null */
export function normalizeTag(input: string): string | null {
  const body = input.replace(/\s+/g, '').replace(/^#+/, '');
  return body ? `#${body}` : null;
}

/** 처음 값과 달라졌는지(미디어는 순서까지 본다) */
export function hasEditChanges(initial: PostEditFormInput, current: PostEditFormInput) {
  const comparable = (form: PostEditFormInput) =>
    JSON.stringify({
      ...form,
      media: form.media.map((item) => item.key),
    });
  return comparable(initial) !== comparable(current);
}
