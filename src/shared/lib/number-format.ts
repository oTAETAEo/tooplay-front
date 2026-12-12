import { getFixedT } from 'i18next';

import type { Language } from '@/shared/i18n';

/** 운동 기록 숫자 표시. 한국어와 일본어 모두 천 단위 쉼표를 쓴다. */
const distanceFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const countFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** 227.94 → '227.9' */
export function formatDistanceKm(km: number): string {
  return distanceFormat.format(km);
}

/** 2227 → '2,227' */
export function formatCount(n: number): string {
  return countFormat.format(n);
}

/**
 * 조회수 같은 큰 수를 줄여 보여준다. 1만 미만은 쉼표만 찍는다.
 * 단위 글자는 문구 파일(common.compactUnit)에 있다. 만(10^4), 억(10^8)은 한국어와 일본어가 같은 크기다.
 * 소수 한 자리는 반올림하지 않고 버리고(33890 → '3.3만'), 100 이상이면 소수를 생략한다.
 * 8312 → '8,312', 338000 → '33.8만', 10220000 → '1,022만', 120000000 → '1.2억'
 */
export function formatCompactCount(n: number, language: Language): string {
  if (n < 10_000) return formatCount(n);
  const t = getFixedT(language);
  const [divisor, unit] =
    n >= 100_000_000
      ? [100_000_000, t('common.compactUnit.eok')]
      : [10_000, t('common.compactUnit.man')];
  const tenths = Math.floor((n * 10) / divisor);
  const value = tenths >= 1000 ? formatCount(Math.floor(tenths / 10)) : String(tenths / 10);
  return `${value}${unit}`;
}
