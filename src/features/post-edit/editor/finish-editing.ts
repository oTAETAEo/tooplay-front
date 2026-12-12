import type { PickedMedia } from '../types';
import { isEdited, type EditState } from './edit-state';

export type EditorItem = { media: PickedMedia; state?: EditState };
export type EditedItem = { media: PickedMedia; state: EditState };

/**
 * 편집 화면의 다음: 편집한 사진만 새 파일로 그리고, 편집하지 않은 사진과 영상은 원본 그대로 둔다
 * (다시 압축하지 않는다). 메모리 때문에 한 장씩 차례로 그린다. 순서는 그대로다.
 */
export async function finishEditing(
  items: EditorItem[],
  render: (item: EditedItem) => Promise<PickedMedia>,
): Promise<PickedMedia[]> {
  const result: PickedMedia[] = [];
  for (const item of items) {
    if (item.media.type === 'PHOTO' && item.state && isEdited(item.state)) {
      result.push(await render({ media: item.media, state: item.state }));
    } else {
      result.push(item.media);
    }
  }
  return result;
}
