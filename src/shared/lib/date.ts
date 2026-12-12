/**
 * 서버 날짜를 화면 문구로 바꾸는 함수들(ADR-0003, ADR-0004).
 * - 서버 값은 받은 문자열 그대로 보관하고, 보여줄 때만 이 함수로 바꾼다.
 * - `Instant`(UTC 시각)는 기기 시간대로 바꾸고, `LocalDate`(날짜만)는 시간대를 적용하지 않는다.
 * - 언어는 기본으로 앱의 현재 언어(i18next)를 쓴다.
 */
import i18n, { getFixedT } from 'i18next';

type FormatOptions = {
  /** 'ko' | 'ja'. 기본값은 앱의 현재 언어 */
  language?: string;
  /** 테스트용. 기본값은 기기 시간대 */
  timeZone?: string;
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

/** 서버 시각 문자열을 Date로. 시간대 표시가 없으면(LocalDateTime) UTC로 본다. */
export function parseServerDate(value: string): Date {
  if (DATE_ONLY.test(value)) return new Date(`${value}T00:00:00Z`);
  // JS Date는 소수점 아래 3자리(밀리초)까지만 읽으므로 나머지는 버린다.
  const trimmed = value.replace(/(\.\d{3})\d+/, '$1');
  return new Date(HAS_ZONE.test(trimmed) ? trimmed : `${trimmed}Z`);
}

function languageOf(options: FormatOptions) {
  return options.language ?? i18n.language ?? 'ko';
}

/** 날짜만 있는 값은 UTC 자정으로 읽었으니 UTC로 그려야 날짜가 밀리지 않는다. */
function timeZoneFor(value: string, options: FormatOptions) {
  return DATE_ONLY.test(value) ? 'UTC' : options.timeZone;
}

/** 2026. 12. 11. (ko) / 2026/12/11 (ja) */
export function formatDate(value: string, options: FormatOptions = {}): string {
  return new Intl.DateTimeFormat(languageOf(options), {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    timeZone: timeZoneFor(value, options),
  }).format(parseServerDate(value));
}

/** 2026. 12. 11. 오후 2:30 (ko) / 2026/12/11 14:30 (ja) */
/** 9월 29일 (ko) / 9月29日 (ja). 사진 보관함 격자를 넘길 때 띄우는 날짜 */
export function formatMonthDay(value: string, options: FormatOptions = {}): string {
  return new Intl.DateTimeFormat(languageOf(options), {
    month: 'long',
    day: 'numeric',
    timeZone: timeZoneFor(value, options),
  }).format(parseServerDate(value));
}

export function formatDateTime(value: string, options: FormatOptions = {}): string {
  return new Intl.DateTimeFormat(languageOf(options), {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: options.timeZone,
  }).format(parseServerDate(value));
}

/**
 * 2025.01.01 • 23:55 (ko, ja 같은 모양). 홈 피드의 글 작성 시각.
 * 날짜와 24시간 시각을 기기 시간대로 바꾸고 두 자리로 채운다.
 */
export function formatDateTimeDot(value: string, options: FormatOptions = {}): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: options.timeZone,
  }).formatToParts(parseServerDate(value));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}.${part('month')}.${part('day')} • ${part('hour')}:${part('minute')}`;
}

/**
 * 피드용 상대 시간: 방금 전, 3분 전, 5시간 전, 어제, 3일 전. 일주일이 넘으면 날짜(formatDate).
 * 기기 시계가 서버보다 늦어 미래 시각이 오면 "방금 전"으로 보여 준다.
 * 앱 엔진(Hermes)에 Intl.RelativeTimeFormat이 없어서 문구 파일(common.time)로 만든다.
 * 변수 이름을 count가 아닌 n으로 쓴다. count는 복수형 규칙(Intl.PluralRules)을 찾는데 한국어·일본어에는 필요 없다.
 */
export function formatRelativeTime(
  value: string,
  options: FormatOptions & { now?: Date } = {},
): string {
  const now = options.now ?? new Date();
  const seconds = Math.max(0, (now.getTime() - parseServerDate(value).getTime()) / 1000);
  if (seconds >= WEEK) return formatDate(value, options);

  const t = getFixedT(languageOf(options));
  if (seconds < MINUTE) return t('common.time.justNow');
  if (seconds < HOUR) return t('common.time.minutesAgo', { n: Math.floor(seconds / MINUTE) });
  if (seconds < DAY) return t('common.time.hoursAgo', { n: Math.floor(seconds / HOUR) });
  const days = Math.floor(seconds / DAY);
  return days === 1 ? t('common.time.yesterday') : t('common.time.daysAgo', { n: days });
}
