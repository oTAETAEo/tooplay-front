import {
  addTags,
  hasEditChanges,
  normalizeTag,
  postEditFormSchema,
  toEditFormValues,
  splitTagInput,
  toEditRequest,
  type PostEditFormInput,
} from './edit-form';
import type { PostEditInfo } from './types';

const info: PostEditInfo = {
  title: '오늘의 라이딩',
  content: null,
  tags: ['#한강'],
  media: [
    {
      id: 10,
      url: 'https://cdn.test/10.jpg',
      thumbnailUrl: 'https://cdn.test/10.webp',
      type: 'PHOTO',
    },
    { id: 11, url: 'https://cdn.test/11.mp4', thumbnailUrl: null, type: 'VIDEO' },
  ],
  shokVisibility: true,
  activityScope: 'PUBLIC',
  activityType: 'Cycling',
  graphVisibility: {
    gps: true,
    power: true,
    pace: false,
    heartRate: true,
    speed: true,
    cadence: false,
  },
};

const newPhoto = {
  kind: 'new' as const,
  key: 'new-1',
  type: 'PHOTO' as const,
  uri: 'file:///a.jpg',
  fileName: 'a.jpg',
  contentType: 'image/jpeg',
  contentLength: 5,
};

describe('toEditFormValues', () => {
  test('서버 값을 폼 값으로 바꾼다. 원래 미디어는 썸네일(없으면 null)로 보인다', () => {
    expect(toEditFormValues(info)).toEqual({
      title: '오늘의 라이딩',
      content: '',
      tags: ['#한강'],
      media: [
        {
          kind: 'existing',
          key: 'media-10',
          id: 10,
          type: 'PHOTO',
          previewUri: 'https://cdn.test/10.webp',
        },
        { kind: 'existing', key: 'media-11', id: 11, type: 'VIDEO', previewUri: null },
      ],
      shokVisibility: true,
      activityScope: 'PUBLIC',
      graphVisibility: info.graphVisibility,
      tagDraft: '',
    });
  });
});

describe('postEditFormSchema', () => {
  const valid = (): PostEditFormInput => toEditFormValues(info);

  test('제목은 앞뒤 공백을 빼고 2자 이상', () => {
    expect(postEditFormSchema.safeParse({ ...valid(), title: '  가 ' }).success).toBe(false);
    const parsed = postEditFormSchema.parse({ ...valid(), title: '  가나 ' });
    expect(parsed.title).toBe('가나');
  });

  test('본문은 2000자까지, 태그는 10개까지', () => {
    expect(postEditFormSchema.safeParse({ ...valid(), content: 'a'.repeat(2000) }).success).toBe(
      true,
    );
    expect(postEditFormSchema.safeParse({ ...valid(), content: 'a'.repeat(2001) }).success).toBe(
      false,
    );
    const tags = Array.from({ length: 11 }, (_, i) => `#t${i}`);
    expect(postEditFormSchema.safeParse({ ...valid(), tags }).success).toBe(false);
  });

  test('쇽에 올리려면 미디어가 1개 이상 있어야 한다', () => {
    const result = postEditFormSchema.safeParse({ ...valid(), media: [] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ['shokVisibility'],
      message: 'shokNeedsMedia',
    });
    expect(
      postEditFormSchema.safeParse({ ...valid(), media: [], shokVisibility: false }).success,
    ).toBe(true);
  });

  test('미디어는 4개까지', () => {
    const media = Array.from({ length: 5 }, (_, i) => ({ ...newPhoto, key: `new-${i}` }));
    expect(postEditFormSchema.safeParse({ ...valid(), media }).success).toBe(false);
  });
});

describe('toEditRequest', () => {
  test('미디어는 보이는 순서대로, 원래 것은 id, 새것은 올린 tmpUrl로 보낸다', () => {
    const values = postEditFormSchema.parse({
      ...toEditFormValues(info),
      media: [newPhoto, ...toEditFormValues(info).media.slice(1)],
    });

    expect(toEditRequest(values, { 'new-1': 'tmp/a.jpg' })).toEqual({
      title: '오늘의 라이딩',
      content: null,
      tags: ['#한강'],
      media: [
        { tmpUrl: 'tmp/a.jpg', type: 'PHOTO' },
        { id: 11, type: 'VIDEO' },
      ],
      shokVisibility: true,
      activityScope: 'PUBLIC',
      graphVisibility: info.graphVisibility,
    });
  });

  test('본문은 공백만이면 null, 아니면 그대로 보낸다', () => {
    const base = toEditFormValues(info);
    expect(
      toEditRequest(postEditFormSchema.parse({ ...base, content: '   ' }), {}).content,
    ).toBeNull();
    expect(
      toEditRequest(postEditFormSchema.parse({ ...base, content: ' 좋은 날 ' }), {}).content,
    ).toBe(' 좋은 날 ');
  });

  test('쇽에 올리면 공개 범위는 전체 공개로 보낸다(서버도 그렇게 바꾼다)', () => {
    const values = postEditFormSchema.parse({
      ...toEditFormValues(info),
      activityScope: 'PRIVATE',
    });
    expect(toEditRequest(values, {}).activityScope).toBe('PUBLIC');
  });

  test('올린 주소가 없는 새 미디어가 있으면 개발자 오류를 던진다', () => {
    const values = postEditFormSchema.parse({ ...toEditFormValues(info), media: [newPhoto] });
    expect(() => toEditRequest(values, {})).toThrow();
  });
});

describe('normalizeTag', () => {
  test('공백을 빼고 앞에 #를 하나만 붙인다. 비면 null', () => {
    expect(normalizeTag(' 한강 라이딩 ')).toBe('#한강라이딩');
    expect(normalizeTag('##야간')).toBe('#야간');
    expect(normalizeTag(' # ')).toBeNull();
  });
});

describe('splitTagInput', () => {
  test('띄어쓰기·쉼표 앞은 칩이 되고 마지막 구분자 뒤 글은 입력칸에 남는다(붙여 넣기도 같다)', () => {
    expect(splitTagInput('야간')).toEqual({ complete: [], rest: '야간' });
    expect(splitTagInput('야간 ')).toEqual({ complete: ['야간'], rest: '' });
    expect(splitTagInput('run,ride')).toEqual({ complete: ['run'], rest: 'ride' });
    expect(splitTagInput('a b, c,')).toEqual({ complete: ['a', 'b', 'c'], rest: '' });
  });
});

describe('addTags', () => {
  test('# 붙여 끝에 더하고, 대소문자만 다른 같은 태그와 빈 글은 넣지 않는다', () => {
    expect(addTags(['#Run'], ['run', ' ', 'ride', '#RIDE'])).toEqual(['#Run', '#ride']);
  });

  test('10개를 넘기지 않는다', () => {
    const nine = Array.from({ length: 9 }, (_, i) => `#t${i}`);
    expect(addTags(nine, ['a', 'b'])).toEqual([...nine, '#a']);
  });
});

describe('태그 입력칸에 남은 글', () => {
  test('완료를 누르지 않은 태그도 저장 값에 들어간다', () => {
    const form = postEditFormSchema.parse({ ...toEditFormValues(info), tagDraft: ' 야간 ' });
    expect(form.tags).toEqual(['#한강', '#야간']);
    expect(form).not.toHaveProperty('tagDraft');
  });
});

describe('hasEditChanges', () => {
  test('값이 같으면 false, 미디어 순서나 칸 하나라도 다르면 true', () => {
    const initial = toEditFormValues(info);
    expect(hasEditChanges(initial, toEditFormValues(info))).toBe(false);
    expect(hasEditChanges(initial, { ...initial, media: [...initial.media].reverse() })).toBe(true);
    expect(
      hasEditChanges(initial, {
        ...initial,
        graphVisibility: { ...initial.graphVisibility, gps: false },
      }),
    ).toBe(true);
  });

  test('제목 앞뒤 공백만 바꾸면 바뀐 것이 아니다(보낼 때 공백을 뺀다)', () => {
    const initial = toEditFormValues(info);
    expect(hasEditChanges(initial, { ...initial, title: `${initial.title} ` })).toBe(false);
  });

  test('입력칸에 남은 태그는 바뀐 것이다. 공백이나 이미 있는 태그면 아니다', () => {
    const initial = toEditFormValues(info);
    expect(hasEditChanges(initial, { ...initial, tagDraft: '야간' })).toBe(true);
    expect(hasEditChanges(initial, { ...initial, tagDraft: ' ' })).toBe(false);
    expect(hasEditChanges(initial, { ...initial, tagDraft: '한강' })).toBe(false);
  });
});
