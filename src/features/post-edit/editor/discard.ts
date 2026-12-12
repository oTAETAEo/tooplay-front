import type { TFunction } from 'i18next';
import { Alert } from 'react-native';

import type { PickedMedia } from '../types';
import { isEdited, type EditState } from './edit-state';

/** 고른 사진 가운데 실제로 편집한 것이 있는지(영상과 처음 상태 그대로인 사진은 빼고) */
export function hasEdits(items: PickedMedia[], edits: Record<string, EditState>): boolean {
  return items.some(
    (item) => item.type === 'PHOTO' && !!edits[item.uri] && isEdited(edits[item.uri]),
  );
}

/** 편집을 버릴지 묻는다. 편집 화면의 X와 Android 뒤로가 같은 질문을 쓴다 */
export function confirmDiscard(t: TFunction, onDiscard: () => void) {
  Alert.alert(t('postEdit.editor.discardTitle'), t('postEdit.editor.discardMessage'), [
    { text: t('postEdit.editor.sheet.cancel'), style: 'cancel' },
    { text: t('postEdit.editor.discard'), style: 'destructive', onPress: onDiscard },
  ]);
}
