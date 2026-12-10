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

  test('문구 파일에 없는 코드는 서버 message를 보여 준다', () => {
    const error = new ApiError(404, 'P001', '해당 게시글을 찾을 수 없습니다.');

    expect(getErrorMessage(error)).toBe('해당 게시글을 찾을 수 없습니다.');
  });

  test('네트워크 오류는 연결을 확인하라는 문구를 쓴다', () => {
    const error = new ApiError(0, 'NETWORK_ERROR', 'GET /posts: network error');

    expect(getErrorMessage(error)).toBe(i18n.t('errors.NETWORK_ERROR'));
  });

  test('서버 message가 비었거나 ApiError가 아니면 일반 오류 문구를 쓴다', () => {
    expect(getErrorMessage(new ApiError(500, 'X999', ''))).toBe(i18n.t('errors.UNKNOWN'));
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
});
