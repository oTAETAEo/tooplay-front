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
