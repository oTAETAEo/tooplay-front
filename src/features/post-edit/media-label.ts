import type { TFunction } from 'i18next';

import type { MediaType } from './types';

/** 미디어 칸을 화면 낭독기가 읽는 이름("2번째 사진"). 미디어 줄과 편집 화면 썸네일이 같이 쓴다 */
export function mediaItemLabel(t: TFunction, type: MediaType, index: number) {
  return t('postEdit.media.item', {
    n: index + 1,
    type: t(type === 'VIDEO' ? 'postEdit.media.video' : 'postEdit.media.photo'),
  });
}
