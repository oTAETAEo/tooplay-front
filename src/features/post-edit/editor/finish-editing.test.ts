import type { PickedMedia } from '../types';
import { INITIAL_EDIT } from './edit-state';
import { finishEditing } from './finish-editing';

const media = (name: string, type: 'PHOTO' | 'VIDEO' = 'PHOTO'): PickedMedia => ({
  type,
  uri: `file:///${name}`,
  fileName: name,
  contentType: type === 'PHOTO' ? 'image/heic' : 'video/quicktime',
  contentLength: 10,
});
const edited = { ...INITIAL_EDIT, filter: 'mono' as const };

test('편집한 사진만 새로 그리고 나머지는 원본 그대로, 순서를 지킨다', async () => {
  const a = media('a.heic');
  const b = media('b.heic');
  const v = media('v.mov', 'VIDEO');
  const rendered = media('edited.jpg');
  const render = jest.fn().mockResolvedValue(rendered);

  const result = await finishEditing(
    [
      { media: a },
      { media: b, state: edited },
      { media: v, state: edited },
      { media: a, state: INITIAL_EDIT },
    ],
    render,
  );

  expect(result).toEqual([a, rendered, v, a]);
  expect(result[0]).toBe(a);
  expect(render).toHaveBeenCalledTimes(1);
  expect(render).toHaveBeenCalledWith({ media: b, state: edited });
});

test('그리다 실패하면 에러를 그대로 던진다', async () => {
  const render = jest.fn().mockRejectedValue(new Error('encode'));
  await expect(finishEditing([{ media: media('a.heic'), state: edited }], render)).rejects.toThrow(
    'encode',
  );
});
