import { t, type TFunction } from 'i18next';

import { ApiError } from '@/shared/api/client';
import { getErrorMessage, getFieldErrorMessage } from '@/shared/i18n';

/** 입력칸 아래에 보이는 에러 문구의 키(profileSetup.errors.*) */
export type ProfileFormErrorKey =
  | 'nickNameRequired'
  | 'nickNameTooLong'
  | 'nickNameTaken'
  | 'statusMsgTooLong'
  | 'photoRejected'
  | 'photoUploadFailed';

/** 폼 에러 message(문구 키)를 칸 아래에 보일 문구로 바꾼다. 에러가 없으면 undefined */
export function formErrorText(translate: TFunction, message?: string) {
  return message ? translate(`profileSetup.errors.${message as ProfileFormErrorKey}`) : undefined;
}

/** 서버 에러를 보여 줄 수 있는 화면의 칸 */
export type SubmitErrorField = 'nickName' | 'statusMsg' | 'photo';

export type SubmitErrorResolution = {
  /** 칸 아래에 보일 에러. 첫 번째 칸으로 포커스를 옮긴다 */
  fields: { name: SubmitErrorField; key: ProfileFormErrorKey }[];
  /** 가입완료 버튼이 화면 아래에 있어 칸이 안 보일 수 있으니 토스트로도 알린다 */
  toast: string;
};

/**
 * 사진을 올리는 단계(업로드 주소 받기, S3에 올리기)에서 실패했다는 표시.
 * 같은 에러 코드(G001 등)라도 어느 단계에서 났는지에 따라 보여 줄 곳이 달라서 감싼다.
 */
export class ProfilePhotoUploadError extends Error {
  constructor(readonly reason: unknown) {
    super('profile photo upload failed');
    this.name = 'ProfilePhotoUploadError';
  }
}

/** 가입 토큰(signupTempToken)이 없거나, 만료됐거나, 이 회원 것이 아니거나, 이미 가입을 끝낸 회원 */
const SIGNUP_SESSION_CODES = new Set(['A001', 'A003', 'A004', 'A005', 'A006']);

/** 서버 입력값 검증(G002)의 필드와 검증 코드(V002 NotBlank, V004 Size) → 화면 칸과 문구 */
const SERVER_FIELD_ERRORS: Record<string, { name: SubmitErrorField; key: ProfileFormErrorKey }> = {
  'nickName:V001': { name: 'nickName', key: 'nickNameRequired' },
  'nickName:V002': { name: 'nickName', key: 'nickNameRequired' },
  'nickName:V004': { name: 'nickName', key: 'nickNameTooLong' },
  'statusMsg:V004': { name: 'statusMsg', key: 'statusMsgTooLong' },
};

const fieldText = (key: ProfileFormErrorKey) => t(`profileSetup.errors.${key}`);

const onField = (name: SubmitErrorField, key: ProfileFormErrorKey, toast = fieldText(key)) => ({
  fields: [{ name, key }],
  toast,
});

const toastOnly = (toast: string): SubmitErrorResolution => ({ fields: [], toast });

/**
 * 가입완료가 실패했을 때 에러를 어느 칸 아래에, 어떤 문구로 보일지 정한다.
 * `inSignup`이 false(프로필 편집)면 가입 토큰 만료 분기를 건너뛴다.
 * 백엔드 `POST /auth/signup/complete`, `.../profile-image/presigned-upload-url`이 던지는 에러 기준이다.
 */
export function resolveSubmitError(
  error: unknown,
  { hadPhoto, inSignup }: { hadPhoto: boolean; inSignup: boolean },
): SubmitErrorResolution {
  const inUpload = error instanceof ProfilePhotoUploadError;
  const cause = inUpload ? error.reason : error;

  if (!(cause instanceof ApiError)) {
    return inUpload ? onField('photo', 'photoUploadFailed') : toastOnly(getErrorMessage(cause));
  }

  if (inSignup && SIGNUP_SESSION_CODES.has(cause.code)) {
    return toastOnly(t('profileSetup.errors.signupExpired'));
  }

  if (inUpload) {
    // 서버가 파일을 거절(G001 형식, 크기 / G002 요청값)했으면 다른 사진을 골라야 한다
    if (cause.code === 'G001' || cause.code === 'G002') return onField('photo', 'photoRejected');
    if (cause.code === 'NETWORK_ERROR') {
      return onField('photo', 'photoUploadFailed', getErrorMessage(cause));
    }
    return onField('photo', 'photoUploadFailed');
  }

  switch (cause.code) {
    case 'MEMBER_002':
      return onField('nickName', 'nickNameTaken');
    case 'MEDIA_UPLOAD_NOT_COMPLETED':
      return onField('photo', 'photoUploadFailed');
    case 'G001':
      // 가입 완료에서 G001은 임시 사진 주소(tmpUrl)가 잘못됐을 때만 난다
      return hadPhoto ? onField('photo', 'photoUploadFailed') : toastOnly(getErrorMessage(cause));
    case 'G002':
      return resolveFieldErrors(cause);
    default:
      return toastOnly(getErrorMessage(cause));
  }
}

/**
 * 저장(가입완료, 프로필 편집)이 실패했을 때 에러를 해당 칸(닉네임, 상태 메시지, 사진) 아래에 보이고
 * 첫 칸으로 포커스를 옮기고, 토스트로도 알린다.
 */
export function showSubmitError(
  error: unknown,
  options: { hadPhoto: boolean; inSignup: boolean },
  setError: (
    name: SubmitErrorField,
    error: { message: string },
    options: { shouldFocus: boolean },
  ) => void,
  showToast: (message: string) => void,
) {
  const resolved = resolveSubmitError(error, options);
  resolved.fields.forEach(({ name, key }, index) =>
    setError(name, { message: key }, { shouldFocus: index === 0 }),
  );
  showToast(resolved.toast);
}

function resolveFieldErrors(error: ApiError): SubmitErrorResolution {
  const fields = error.fieldErrors.flatMap((fieldError) => {
    const target = SERVER_FIELD_ERRORS[`${fieldError.field}:${fieldError.code}`];
    return target ? [target] : [];
  });
  if (fields.length > 0) return { fields, toast: fieldText(fields[0].key) };

  const [first] = error.fieldErrors;
  return toastOnly(first ? getFieldErrorMessage(first) : getErrorMessage(error));
}
