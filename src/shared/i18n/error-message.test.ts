import { ApiError } from '@/shared/api/client';

import { getErrorMessage, getFieldErrorMessage } from './error-message';
import { i18n, setupI18n } from './index';

beforeAll(() => setupI18n('ko'));
afterEach(() => i18n.changeLanguage('ko'));

describe('getErrorMessage (에러 → 화면 문구)', () => {
  test('문구 파일에 있는 코드는 서버 message 대신 현재 언어의 문구를 쓴다', async () => {
    const error = new ApiError(429, 'A009', '요청 횟수가 너무 많습니다.');

    const ko = getErrorMessage(error);
    await i18n.changeLanguage('ja');
    const ja = getErrorMessage(error);

    expect(ko).toBe(i18n.getFixedT('ko')('errors.A009'));
    expect(ja).toBe(i18n.getFixedT('ja')('errors.A009'));
    expect(ja).not.toBe(ko);
  });

  test('한국어에서는 문구 파일에 없는 코드면 서버 message를 보여 준다', () => {
    const error = new ApiError(404, 'P001', '해당 게시글을 찾을 수 없습니다.');

    expect(getErrorMessage(error)).toBe('해당 게시글을 찾을 수 없습니다.');
  });

  test('일본어에서는 문구 파일에 없는 코드면 한국어 서버 message 대신 HTTP 상태별 문구를 쓴다', async () => {
    await i18n.changeLanguage('ja');

    const message = getErrorMessage(new ApiError(404, 'P001', '해당 게시글을 찾을 수 없습니다.'));

    expect(message).toBe(i18n.t('errors.HTTP_404'));
    expect(message).not.toMatch(/[가-힣]/);
  });

  test.each([
    [400, 'HTTP_400'],
    [401, 'HTTP_401'],
    [403, 'HTTP_403'],
    [404, 'HTTP_404'],
    [409, 'HTTP_409'],
    [413, 'HTTP_413'],
    [429, 'HTTP_429'],
    [500, 'HTTP_5XX'],
    [503, 'HTTP_5XX'],
  ] as const)('서버 message가 없으면 상태 %i에 맞는 문구(%s)를 쓴다', (status, key) => {
    expect(getErrorMessage(new ApiError(status, 'X999', ''))).toBe(i18n.t(`errors.${key}`));
  });

  test('상태별 문구도 없으면 일반 오류 문구를 쓴다', async () => {
    expect(getErrorMessage(new ApiError(418, 'X999', ''))).toBe(i18n.t('errors.UNKNOWN'));
    await i18n.changeLanguage('ja');
    expect(getErrorMessage(new ApiError(418, 'X999', '서버 문구'))).toBe(i18n.t('errors.UNKNOWN'));
  });

  test('껍데기가 아닌 응답(게이트웨이 HTML 등)은 개발용 message 대신 상태별 문구를 쓴다', () => {
    const error = new ApiError(502, 'UNKNOWN', 'GET /posts failed with 502');

    expect(getErrorMessage(error)).toBe(i18n.t('errors.HTTP_5XX'));
  });

  test('네트워크 오류는 연결을 확인하라는 문구를 쓴다', () => {
    const error = new ApiError(0, 'NETWORK_ERROR', 'GET /posts: network error');

    expect(getErrorMessage(error)).toBe(i18n.t('errors.NETWORK_ERROR'));
  });

  test('ApiError가 아니면 일반 오류 문구를 쓴다', () => {
    expect(getErrorMessage(new Error('boom'))).toBe(i18n.t('errors.UNKNOWN'));
  });
});

describe('getFieldErrorMessage (입력값 에러)', () => {
  test('필드 에러 코드가 문구 파일에 있으면 그 문구, 없으면 서버 message', () => {
    expect(getFieldErrorMessage({ field: 'x', code: 'G002', message: '서버' })).toBe(
      i18n.t('errors.G002'),
    );
    expect(getFieldErrorMessage({ field: 'title', code: 'T001', message: '제목은 필수' })).toBe(
      '제목은 필수',
    );
  });

  test('일본어에서는 문구 파일에 없는 필드 에러 코드면 입력값 확인 문구를 쓴다', async () => {
    await i18n.changeLanguage('ja');

    expect(getFieldErrorMessage({ field: 'title', code: 'T001', message: '제목은 필수' })).toBe(
      i18n.t('errors.G002'),
    );
  });
});
