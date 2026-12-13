import { ApiError } from '@/shared/api/client';
import { i18n, setupI18n } from '@/shared/i18n';

import {
  formErrorText,
  ProfilePhotoUploadError,
  resolveSubmitError,
  showSubmitError,
  type ProfileFormErrorKey,
} from './submit-error';

beforeAll(() => setupI18n('ko'));

const text = (key: ProfileFormErrorKey | 'signupExpired') => i18n.t(`profileSetup.errors.${key}`);

describe('resolveSubmitError (가입완료 실패 → 어디에 무엇을 보일지)', () => {
  test('편집에서는 A004를 가입 만료로 보지 않는다', () => {
    const result = resolveSubmitError(new ApiError(401, 'A004', 'x'), {
      hadPhoto: false,
      inSignup: false,
    });

    expect(result.toast).not.toBe(text('signupExpired'));
  });

  test('이미 쓰는 닉네임(MEMBER_002)은 닉네임 아래에 보인다', () => {
    const result = resolveSubmitError(new ApiError(400, 'MEMBER_002', '중복'), {
      hadPhoto: false,
      inSignup: true,
    });

    expect(result.fields).toEqual([{ name: 'nickName', key: 'nickNameTaken' }]);
    expect(result.toast).toBe(text('nickNameTaken'));
  });

  test('입력값 검증 실패(G002)는 서버가 짚은 칸 아래에 보인다', () => {
    const error = new ApiError(400, 'G002', '입력값 검증에 실패했습니다.', [
      { field: 'nickName', code: 'V004', message: '닉네임은 12자 이하여야 합니다.' },
      { field: 'statusMsg', code: 'V004', message: '상태메시지는 30자 이하여야 합니다.' },
    ]);

    const result = resolveSubmitError(error, { hadPhoto: false, inSignup: true });

    expect(result.fields).toEqual([
      { name: 'nickName', key: 'nickNameTooLong' },
      { name: 'statusMsg', key: 'statusMsgTooLong' },
    ]);
    expect(result.toast).toBe(text('nickNameTooLong'));
  });

  test('빈 닉네임(V002)은 닉네임을 입력하라고 보인다', () => {
    const error = new ApiError(400, 'G002', '', [
      { field: 'nickName', code: 'V002', message: '닉네임은 필수입니다.' },
    ]);

    expect(resolveSubmitError(error, { hadPhoto: false, inSignup: true }).fields).toEqual([
      { name: 'nickName', key: 'nickNameRequired' },
    ]);
  });

  test('화면에 칸이 없는 항목의 검증 실패는 토스트로만 알린다', () => {
    const error = new ApiError(400, 'G002', '', [
      { field: 'country', code: 'V004', message: '국가 코드는 3자 이하여야 합니다.' },
    ]);

    const result = resolveSubmitError(error, { hadPhoto: false, inSignup: true });

    expect(result.fields).toEqual([]);
    expect(result.toast).toBe('국가 코드는 3자 이하여야 합니다.');
  });

  test('가입 토큰이 만료되거나 맞지 않으면(A001, A003~A006) 다시 로그인하라고 알린다', () => {
    for (const code of ['A001', 'A003', 'A004', 'A005', 'A006']) {
      const complete = resolveSubmitError(new ApiError(401, code, ''), {
        hadPhoto: false,
        inSignup: true,
      });
      const upload = resolveSubmitError(new ProfilePhotoUploadError(new ApiError(401, code, '')), {
        hadPhoto: true,
        inSignup: true,
      });

      expect(complete).toEqual({ fields: [], toast: text('signupExpired') });
      expect(upload).toEqual({ fields: [], toast: text('signupExpired') });
    }
  });

  describe('사진', () => {
    test('서버가 사진을 받지 않으면(형식, 크기) 사진 아래에 다른 사진을 고르라고 보인다', () => {
      const rejected = new ApiError(400, 'G001', '파일 크기가 제한을 초과했습니다.');

      const result = resolveSubmitError(new ProfilePhotoUploadError(rejected), {
        hadPhoto: true,
        inSignup: true,
      });

      expect(result.fields).toEqual([{ name: 'photo', key: 'photoRejected' }]);
      expect(result.toast).toBe(text('photoRejected'));
    });

    test('S3에 올리다 실패하면 사진 아래에 다시 시도하라고 보인다', () => {
      const failed = new ApiError(403, 'UPLOAD_FAILED', 'PUT failed');

      const result = resolveSubmitError(new ProfilePhotoUploadError(failed), {
        hadPhoto: true,
        inSignup: true,
      });

      expect(result.fields).toEqual([{ name: 'photo', key: 'photoUploadFailed' }]);
      expect(result.toast).toBe(text('photoUploadFailed'));
    });

    test('올리다 인터넷이 끊기면 사진 아래 안내와 함께 연결 확인 토스트를 보인다', () => {
      const offline = new ApiError(0, 'NETWORK_ERROR', 'network');

      const result = resolveSubmitError(new ProfilePhotoUploadError(offline), {
        hadPhoto: true,
        inSignup: true,
      });

      expect(result.fields).toEqual([{ name: 'photo', key: 'photoUploadFailed' }]);
      expect(result.toast).toBe(i18n.t('errors.NETWORK_ERROR'));
    });

    test('가입 완료 때 사진이 아직 올라가지 않았다면(MEDIA_UPLOAD_NOT_COMPLETED) 사진 아래에 보인다', () => {
      const error = new ApiError(400, 'MEDIA_UPLOAD_NOT_COMPLETED', '업로드 미완료');

      expect(resolveSubmitError(error, { hadPhoto: true, inSignup: true }).fields).toEqual([
        { name: 'photo', key: 'photoUploadFailed' },
      ]);
    });

    test('가입 완료 때 G001은 사진을 보냈을 때만 사진 문제로 본다', () => {
      const error = new ApiError(400, 'G001', 'tmpUrl 경로가 유효하지 않습니다.');

      expect(resolveSubmitError(error, { hadPhoto: true, inSignup: true }).fields).toEqual([
        { name: 'photo', key: 'photoUploadFailed' },
      ]);
      expect(resolveSubmitError(error, { hadPhoto: false, inSignup: true })).toEqual({
        fields: [],
        toast: i18n.t('errors.G001'),
      });
    });
  });

  test('그 밖의 에러(약관 미동의, 탈퇴, 네트워크, 서버 오류)는 토스트로 알린다', () => {
    expect(
      resolveSubmitError(new ApiError(400, 'TERMS_002', ''), { hadPhoto: false, inSignup: true }),
    ).toEqual({
      fields: [],
      toast: i18n.t('errors.TERMS_002'),
    });
    expect(
      resolveSubmitError(new ApiError(0, 'NETWORK_ERROR', ''), { hadPhoto: false, inSignup: true }),
    ).toEqual({
      fields: [],
      toast: i18n.t('errors.NETWORK_ERROR'),
    });
    expect(resolveSubmitError(new Error('boom'), { hadPhoto: false, inSignup: true })).toEqual({
      fields: [],
      toast: i18n.t('errors.UNKNOWN'),
    });
  });
});

describe('formErrorText', () => {
  test('문구 키를 칸 아래 문구로 바꾸고, 에러가 없으면 undefined', () => {
    expect(formErrorText(i18n.t, 'nickNameTaken')).toBe(text('nickNameTaken'));
    expect(formErrorText(i18n.t, undefined)).toBeUndefined();
  });
});

describe('showSubmitError', () => {
  test('칸마다 에러를 넣고 첫 칸에만 포커스를 옮기고, 토스트로도 알린다', () => {
    const setError = jest.fn();
    const showToast = jest.fn();
    const error = new ApiError(400, 'G002', 'x', [
      { field: 'nickName', code: 'V004', message: 'x' },
      { field: 'statusMsg', code: 'V004', message: 'x' },
    ]);

    showSubmitError(error, { hadPhoto: false, inSignup: true }, setError, showToast);

    expect(setError.mock.calls).toEqual([
      ['nickName', { message: 'nickNameTooLong' }, { shouldFocus: true }],
      ['statusMsg', { message: 'statusMsgTooLong' }, { shouldFocus: false }],
    ]);
    expect(showToast).toHaveBeenCalledWith(text('nickNameTooLong'));
  });
});
