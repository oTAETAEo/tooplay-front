import type { TFunction } from 'i18next';

import { formatCount, formatDistanceKm } from '@/shared/lib/number-format';
import type { LatLng } from '@/shared/lib/polyline';
import { formatDuration, formatPace } from '@/shared/lib/workout-format';

import type { PostWorkout } from '../types';
import type { StickerStyle } from './edit-state';
import type { Size } from './geometry';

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

/** 스티커에 그릴 내용(문구와 경로). 편집 화면이 글의 기록으로 한 번 만든다 */
export type StickerContent = {
  card: StickerLine[];
  distance: StickerValue | null;
  /** 경로 스티커 아래 거리 글자("42.5 km"). 언어마다 어순을 바꿀 수 있게 문구 파일로 만든다 */
  distanceText: string | null;
  route: LatLng[] | null;
};

export function stickerContent(workout: PostWorkout, t: TFunction): StickerContent {
  const lines = stickerLines(workout, t);
  const distanceText = lines.distance
    ? t('postEdit.editor.sticker.valueWithUnit', {
        value: lines.distance.value,
        unit: lines.distance.unit ?? '',
      }).trim()
    : null;
  return { ...lines, distanceText, route: workout.route };
}

/**
 * GPS 경로를 상자 안 점으로 바꾼다. 경도는 위도에 따라 줄여(cos) 모양을 지키고, 북쪽이 위,
 * 가로세로 비율을 지켜 가운데에 맞춘다.
 */
export function fitRoute(route: LatLng[], box: Size): { x: number; y: number }[] {
  const lats = route.map((p) => p.lat);
  const midLat = ((Math.min(...lats) + Math.max(...lats)) / 2) * (Math.PI / 180);
  const raw = route.map((p) => ({ x: p.lng * Math.cos(midLat), y: -p.lat }));
  const minX = Math.min(...raw.map((p) => p.x));
  const maxX = Math.max(...raw.map((p) => p.x));
  const minY = Math.min(...raw.map((p) => p.y));
  const maxY = Math.max(...raw.map((p) => p.y));
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const scale = Math.min(
    spanX > 0 ? box.width / spanX : Infinity,
    spanY > 0 ? box.height / spanY : Infinity,
  );
  const k = Number.isFinite(scale) ? scale : 0;
  const offsetX = (box.width - spanX * k) / 2;
  const offsetY = (box.height - spanY * k) / 2;
  return raw.map((p) => ({ x: offsetX + (p.x - minX) * k, y: offsetY + (p.y - minY) * k }));
}

/** 글자 너비를 칸에 맞추는 배율(넘칠 때만 줄인다) */
export function fitScale(contentWidth: number, available: number): number {
  return contentWidth > available ? available / contentWidth : 1;
}
