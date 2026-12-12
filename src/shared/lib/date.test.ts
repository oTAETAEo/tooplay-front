import { setupI18n } from '@/shared/i18n';

import {
  formatDate,
  formatMonthDay,
  formatDateTime,
  formatDateTimeDot,
  formatRelativeTime,
  parseServerDate,
} from './date';

beforeAll(() => setupI18n('ko'));

// 기기 시간대와 상관없이 같은 결과가 나오게 시간대를 정해서 테스트한다.
const seoul = { timeZone: 'Asia/Seoul' };
const newYork = { timeZone: 'America/New_York' };

describe('parseServerDate', () => {
  test('UTC 시각(Instant, ...Z)을 그대로 읽는다', () => {
    expect(parseServerDate('2026-12-11T03:00:00Z').toISOString()).toBe('2026-12-11T03:00:00.000Z');
  });

  test('시간대가 없는 시각(LocalDateTime)은 UTC로 본다', () => {
    expect(parseServerDate('2026-12-11T03:00:00.123456').toISOString()).toBe(
      '2026-12-11T03:00:00.123Z',
    );
  });
});

describe('formatMonthDay', () => {
  test('월과 일만 기기 시간대로 보여 준다(사진 보관함 날짜)', () => {
    expect(formatMonthDay('2026-09-28T20:00:00Z', { language: 'ko', ...seoul })).toBe('9월 29일');
    expect(formatMonthDay('2026-09-28T20:00:00Z', { language: 'ja', ...seoul })).toBe('9月29日');
  });
});

describe('formatDate', () => {
  test('UTC 시각을 기기 시간대의 날짜로 보여 준다(서울은 다음 날이 될 수 있다)', () => {
    // UTC 12월 11일 20시 = 서울 12월 12일 5시
    expect(formatDate('2026-12-11T20:00:00Z', { language: 'ko', ...seoul })).toBe('2026. 12. 12.');
    expect(formatDate('2026-12-11T20:00:00Z', { language: 'ja', ...seoul })).toBe('2026/12/12');
  });

  test('날짜만 있는 값(LocalDate)은 시간대 때문에 하루가 밀리지 않는다', () => {
    expect(formatDate('2026-12-11', { language: 'ko', ...newYork })).toBe('2026. 12. 11.');
  });
});

describe('formatDateTime', () => {
  test('날짜와 시각을 기기 시간대로 보여 준다', () => {
    expect(formatDateTime('2026-12-11T05:30:00Z', { language: 'ko', ...seoul })).toBe(
      '2026. 12. 11. 오후 2:30',
    );
    expect(formatDateTime('2026-12-11T05:30:00Z', { language: 'ja', ...seoul })).toBe(
      '2026/12/11 14:30',
    );
  });
});

describe('formatDateTimeDot (피드의 "2025.01.01 • 23:55")', () => {
  test('날짜와 24시간 시각을 기기 시간대로, 두 자리로 채워 보여 준다', () => {
    expect(formatDateTimeDot('2025-01-01T14:55:00Z', { timeZone: 'Asia/Seoul' })).toBe(
      '2025.01.01 • 23:55',
    );
  });

  test('일본어도 같은 모양이다', () => {
    expect(
      formatDateTimeDot('2025-01-01T14:55:00Z', { language: 'ja', timeZone: 'Asia/Tokyo' }),
    ).toBe('2025.01.01 • 23:55');
  });

  test('자정은 24:00이 아니라 다음 날 00:00이다', () => {
    expect(formatDateTimeDot('2025-01-01T15:00:00Z', { timeZone: 'Asia/Seoul' })).toBe(
      '2025.01.02 • 00:00',
    );
  });
});

describe('formatRelativeTime (피드의 "3분 전")', () => {
  const now = new Date('2026-12-11T12:00:00Z');
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000).toISOString();
  const ko = (iso: string) => formatRelativeTime(iso, { language: 'ko', now, ...seoul });

  test('1분이 안 됐으면 "방금 전"', () => {
    expect(ko(ago(30))).toBe('방금 전');
  });

  test('1시간 안은 분, 하루 안은 시간 단위', () => {
    expect(ko(ago(3 * 60))).toBe('3분 전');
    expect(ko(ago(5 * 3600))).toBe('5시간 전');
  });

  test('일주일 안은 일 단위이고 하루 전은 "어제"', () => {
    expect(ko(ago(26 * 3600))).toBe('어제');
    expect(ko(ago(3 * 86400))).toBe('3일 전');
  });

  test('일주일이 넘으면 날짜로 보여 준다', () => {
    expect(ko(ago(8 * 86400))).toBe('2026. 12. 3.');
  });

  test('기기 시계가 서버보다 늦어 미래 시각이 와도 "방금 전"', () => {
    expect(ko(ago(-120))).toBe('방금 전');
  });

  test('일본어', () => {
    expect(formatRelativeTime(ago(3 * 60), { language: 'ja', now, ...seoul })).toBe('3分前');
    expect(formatRelativeTime(ago(26 * 3600), { language: 'ja', now, ...seoul })).toBe('昨日');
  });

  test('Hermes(앱 엔진)에는 Intl.RelativeTimeFormat이 없어도 동작한다', () => {
    // Hermes 환경을 흉내 내려고 잠시 지운다.
    const intl = Intl as unknown as Record<string, unknown>;
    const original = intl.RelativeTimeFormat;
    delete intl.RelativeTimeFormat;
    try {
      expect(ko(ago(3 * 60))).toBe('3분 전');
    } finally {
      intl.RelativeTimeFormat = original;
    }
  });
});
