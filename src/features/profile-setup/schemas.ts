import { z } from 'zod';

import { COUNTRIES, GENDERS, GPS_HIDE_SCOPES, SCOPES } from './types';

/** 백엔드 CompleteSignInRequest의 @Size 제한 */
export const NICKNAME_MAX_LENGTH = 12;
export const STATUS_MESSAGE_MAX_LENGTH = 30;

/**
 * 프로필 등록 폼. 에러 message는 문구 키(`profileSetup.errors.<message>`)다.
 * 닉네임은 앞뒤 공백을 뺀 값으로 검사하고 보낸다(백엔드도 trim해서 저장한다).
 */
export const profileFormSchema = z.object({
  nickName: z
    .string()
    .trim()
    .min(1, 'nickNameRequired')
    .max(NICKNAME_MAX_LENGTH, 'nickNameTooLong'),
  statusMsg: z.string().max(STATUS_MESSAGE_MAX_LENGTH, 'statusMsgTooLong'),
  gender: z.enum(GENDERS).nullable(),
  country: z.enum(COUNTRIES),
  profileScope: z.enum(SCOPES),
  activityScope: z.enum(SCOPES),
  gpsHideRangeStart: z.enum(GPS_HIDE_SCOPES),
  gpsHideRangeEnd: z.enum(GPS_HIDE_SCOPES),
  photo: z
    .object({
      uri: z.string(),
      fileName: z.string(),
      contentType: z.string(),
      contentLength: z.number(),
    })
    .nullable(),
});

/** 폼에 들어 있는 값(입력 그대로) */
export type ProfileFormInput = z.input<typeof profileFormSchema>;
/** 검사를 통과한 값(닉네임 trim 뒤) */
export type ProfileFormValues = z.output<typeof profileFormSchema>;

export const DEFAULT_PROFILE_FORM: ProfileFormInput = {
  nickName: '',
  statusMsg: '',
  gender: null,
  country: 'KR',
  profileScope: 'PUBLIC',
  activityScope: 'PUBLIC',
  gpsHideRangeStart: 'NONE',
  gpsHideRangeEnd: 'NONE',
  photo: null,
};
