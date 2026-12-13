import type { TFunction } from 'i18next';
import { Alert } from 'react-native';

import type { PickedMedia } from '../types';
import { confirmDiscardIfEdited, hasEdits, isPhotoEdited } from './discard';
import { INITIAL_EDIT } from './edit-state';

const media = (uri: string, type: PickedMedia['type'] = 'PHOTO'): PickedMedia => ({
  type,
  uri,
  fileName: `${uri}.jpg`,
  contentType: 'image/jpeg',
  contentLength: 1,
});
const t = ((key: string) => key) as unknown as TFunction;
const edited = { ...INITIAL_EDIT, rotate90: 1 as const };

afterEach(() => jest.restoreAllMocks());

test('편집한 사진만 편집한 것으로 본다(처음 상태, 편집 없음, 영상은 아니다)', () => {
  const edits = { a: edited, b: INITIAL_EDIT, v: edited };
  expect(isPhotoEdited(media('a'), edits)).toBe(true);
  expect(isPhotoEdited(media('b'), edits)).toBe(false);
  expect(isPhotoEdited(media('c'), edits)).toBe(false);
  expect(isPhotoEdited(media('v', 'VIDEO'), edits)).toBe(false);
  expect(hasEdits([media('b'), media('a')], edits)).toBe(true);
  expect(hasEdits([media('b'), media('v', 'VIDEO')], edits)).toBe(false);
});

test('편집한 사진이 없으면 묻지 않고 바로 떠난다', () => {
  const alert = jest.spyOn(Alert, 'alert');
  const onDiscard = jest.fn();
  confirmDiscardIfEdited([media('a')], {}, t, onDiscard);
  expect(alert).not.toHaveBeenCalled();
  expect(onDiscard).toHaveBeenCalledTimes(1);
});

test('편집한 사진이 있으면 묻고, 버리기를 눌러야 떠난다', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const onDiscard = jest.fn();
  confirmDiscardIfEdited([media('a')], { a: edited }, t, onDiscard);
  expect(onDiscard).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0][2] ?? [];
  buttons.find((button) => button.style === 'destructive')?.onPress?.();
  expect(onDiscard).toHaveBeenCalledTimes(1);
});
