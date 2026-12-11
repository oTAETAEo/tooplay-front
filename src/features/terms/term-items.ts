import type { IconName } from '@/shared/ui';

import type { TermType } from './types';

/**
 * 약관 동의 화면에 보여 줄 항목. 위에서부터 이 순서로 그린다.
 * 문구 키는 terms.json의 `<textKey>.title`, `<textKey>.description`이다.
 * 아이콘 크기는 시안에서 잰 값이다(문서 24, 방패 28).
 */
export const TERM_ITEMS: readonly {
  type: TermType;
  textKey: 'termsOfService' | 'privacyPolicy';
  icon: IconName;
  iconSize: number;
}[] = [
  { type: 'TERMS_OF_SERVICE', textKey: 'termsOfService', icon: 'description', iconSize: 24 },
  { type: 'PRIVACY_POLICY', textKey: 'privacyPolicy', icon: 'shieldLock', iconSize: 28 },
];

export function findTermItem(type: TermType) {
  return TERM_ITEMS.find((item) => item.type === type);
}
