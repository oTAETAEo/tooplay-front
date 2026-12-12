import type { TFunction } from 'i18next';

import { formatCount, formatDistanceKm } from '@/shared/lib/number-format';
import { formatDuration, formatPace } from '@/shared/lib/workout-format';

import type { PostWorkout } from '../types';
import type { StickerStyle } from './edit-state';

export type StickerValue = { value: string; unit: string | null };
export type StickerLine = StickerValue & { label: string };

/** 스티커에 쓸 문구. 숫자 형식은 글 상세와 같다(거리 소수 한 자리, 시간 h:mm:ss, 페이스 m'ss"). */
export function stickerLines(
  workout: PostWorkout,
  t: TFunction,
): { card: StickerLine[]; distance: StickerValue | null } {
  const distance =
    workout.distanceKm === null
      ? null
      : { value: formatDistanceKm(workout.distanceKm), unit: 'km' };
  const card: (StickerLine | null)[] = [
    distance && { label: t('postEdit.editor.sticker.distance'), ...distance },
    workout.movingTimeSec === null
      ? null
      : {
          label: t('postEdit.editor.sticker.movingTime'),
          value: formatDuration(workout.movingTimeSec),
          unit: null,
        },
    workout.type === 'Running'
      ? workout.avgPaceMinPerKm === null
        ? null
        : {
            label: t('postEdit.editor.sticker.avgPace'),
            value: formatPace(workout.avgPaceMinPerKm),
            unit: '/km',
          }
      : workout.elevGainM === null
        ? null
        : {
            label: t('postEdit.editor.sticker.elevation'),
            value: formatCount(workout.elevGainM),
            unit: 'm',
          },
  ];
  return { card: card.filter((line): line is StickerLine => line !== null), distance };
}

/** 이 글로 그릴 수 있는 스티커. 기록을 못 받았거나 값이 없으면 빼고, 경로가 없으면 경로를 뺀다. */
export function availableStickers(workout: PostWorkout | undefined): StickerStyle[] {
  if (!workout) return [];
  const hasCard =
    workout.distanceKm !== null ||
    workout.movingTimeSec !== null ||
    (workout.type === 'Running' ? workout.avgPaceMinPerKm : workout.elevGainM) !== null;
  if (!hasCard) return [];
  const styles: StickerStyle[] = ['card'];
  if (workout.route) styles.push('route');
  if (workout.distanceKm !== null) styles.push('distance');
  return styles;
}
