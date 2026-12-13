import type { TFunction } from 'i18next';
import { Alert } from 'react-native';

import type { PickedMedia } from '../types';
import { isEdited, type EditState } from './edit-state';

/** 이 사진을 실제로 편집했는지(영상과 처음 상태 그대로인 사진은 아니다) */
export function isPhotoEdited(item: PickedMedia, edits: Record<string, EditState>): boolean {
  const state = edits[item.uri];
  return item.type === 'PHOTO' && !!state && isEdited(state);
}

/** 고른 사진 가운데 실제로 편집한 것이 있는지 */
export function hasEdits(items: PickedMedia[], edits: Record<string, EditState>): boolean {
  return items.some((item) => isPhotoEdited(item, edits));
}

/** 편집을 버릴지 묻는다. 편집 화면의 X와 Android 뒤로가 같은 질문을 쓴다 */
export function confirmDiscard(t: TFunction, onDiscard: () => void) {
  Alert.alert(t('postEdit.editor.discardTitle'), t('postEdit.editor.discardMessage'), [
    { text: t('postEdit.editor.sheet.cancel'), style: 'cancel' },
    { text: t('postEdit.editor.discard'), style: 'destructive', onPress: onDiscard },
  ]);
}

/** 편집한 사진이 있으면 버릴지 묻고, 없으면 바로 떠난다 */
export function confirmDiscardIfEdited(
  items: PickedMedia[],
  edits: Record<string, EditState>,
  t: TFunction,
  onDiscard: () => void,
) {
  if (hasEdits(items, edits)) confirmDiscard(t, onDiscard);
  else onDiscard();
}
