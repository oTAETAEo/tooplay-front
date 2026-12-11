import { formatCount, formatDistanceKm } from '@/shared/lib/number-format';

import type { StatItem } from './types';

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

/** 기록 카드 한 칸의 값과 단위. 값이 없으면 '-'. */
export function formatStatValue(stat: StatItem): { value: string; unit: string | null } {
  if (stat.value === null) return { value: '-', unit: stat.unit };
  switch (stat.key) {
    case 'distance':
      return { value: formatDistanceKm(stat.value), unit: stat.unit };
    case 'moving_time':
      return { value: formatDuration(stat.value), unit: null };
    case 'avg_pace':
    case 'max_pace':
      return { value: formatPace(stat.value), unit: stat.unit };
    default:
      return { value: formatCount(stat.value), unit: stat.unit };
  }
}

/** 그래프 가로축 위치. sec → 분, m → km 숫자 문자열(단위는 화면에서 붙인다). */
export function formatAxisPosition(t: number, xAxisUnit: 'sec' | 'm' | null): string {
  if (xAxisUnit === 'sec') return String(Math.round(t / 60));
  if (xAxisUnit === 'm') return (t / 1000).toFixed(1);
  return '';
}
