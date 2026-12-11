import type { IconName } from '@/shared/ui';

import type { TermType } from './types';

/**
 * 약관 동의 화면에 보여 줄 항목. 위에서부터 이 순서로 그린다.
 * 문구 키는 terms.json의 `<textKey>.title`, `<textKey>.description`이다.
 * 아이콘 크기는 시안에서 잰 값이다(문서 24, 방패 28).
 * 약관 보기 시트의 오른쪽 위 그림은 시안 3x 원본 크기의 1/3이다.
 */
export const TERM_ITEMS: readonly {
  type: TermType;
  textKey: 'termsOfService' | 'privacyPolicy';
  icon: IconName;
  iconSize: number;
  /** require()로 불러온 로컬 그림(Metro가 숫자 id로 바꾼다) */
  sheetImage: number;
  sheetImageSize: { width: number; height: number };
}[] = [
  {
    type: 'TERMS_OF_SERVICE',
    textKey: 'termsOfService',
    icon: 'description',
    iconSize: 24,
    sheetImage: require('@/assets/images/terms/terms-sheet-service.png'),
    sheetImageSize: { width: 121, height: 100 },
  },
  {
    type: 'PRIVACY_POLICY',
    textKey: 'privacyPolicy',
    icon: 'shieldLock',
    iconSize: 28,
    sheetImage: require('@/assets/images/terms/terms-sheet-privacy.png'),
    sheetImageSize: { width: 140, height: 115 },
  },
];

export function findTermItem(type: TermType) {
  return TERM_ITEMS.find((item) => item.type === type);
}
