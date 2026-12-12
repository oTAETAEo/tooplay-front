/** 운동 기록 시간·페이스 표시. 글 상세와 사진 편집기의 운동 기록 스티커가 함께 쓴다. */

const pad = (n: number) => String(n).padStart(2, '0');

/** 4350 → '1:12:30', 1830 → '30:30' */
export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** 분/km 소수 → 5.5 → `5'30"`. 초를 먼저 반올림해서 60초가 나오지 않게 한다. */
export function formatPace(minPerKm: number): string {
  const total = Math.round(minPerKm * 60);
  return `${Math.floor(total / 60)}'${pad(total % 60)}"`;
}
