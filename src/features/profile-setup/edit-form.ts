import { z } from 'zod';

import { DEFAULT_PROFILE_FORM, profileFormSchema } from './schemas';
import {
  COUNTRIES,
  GENDERS,
  GPS_HIDE_SCOPES,
  SCOPES,
  type ProfileEditInfo,
  type UpdateProfileRequest,
} from './types';

/** 프로필 편집 폼. 가입 폼에 "지금 사진을 내린다" 표시가 더해진다 */
export const profileEditFormSchema = profileFormSchema.extend({ removePhoto: z.boolean() });

export type ProfileEditFormInput = z.input<typeof profileEditFormSchema>;
export type ProfileEditFormValues = z.output<typeof profileEditFormSchema>;

function pick<T extends string>(options: readonly T[], value: string | null, fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

/** 서버 값을 폼 값으로. 모르는 값(서비스 밖 국가 등)과 null은 가입 폼 기본값으로 채운다 */
export function toEditFormValues(info: ProfileEditInfo): ProfileEditFormInput {
  const d = DEFAULT_PROFILE_FORM;
  return {
    nickName: info.nickName,
    statusMsg: info.statusMsg ?? '',
    gender: pick(GENDERS, info.gender, d.gender),
    country: pick(COUNTRIES, info.country, d.country),
    profileScope: pick(SCOPES, info.profileScope, d.profileScope),
    activityScope: pick(SCOPES, info.activityScope, d.activityScope),
    gpsHideRangeStart: pick(GPS_HIDE_SCOPES, info.gpsHideRangeStart, d.gpsHideRangeStart),
    gpsHideRangeEnd: pick(GPS_HIDE_SCOPES, info.gpsHideRangeEnd, d.gpsHideRangeEnd),
    photo: null,
    removePhoto: false,
  };
}

const PLAIN_KEYS = [
  'statusMsg',
  'gender',
  'country',
  'profileScope',
  'activityScope',
  'gpsHideRangeStart',
  'gpsHideRangeEnd',
] as const;

/** 처음 값과 다른 항목만 담는다. 닉네임은 trim해서 견주고 trim한 값을 보낸다. 사진은 따로 다룬다 */
export function buildProfilePatch(
  initial: ProfileEditFormInput,
  current: ProfileEditFormInput,
): UpdateProfileRequest {
  const patch: UpdateProfileRequest = {};
  const nickName = current.nickName.trim();
  if (nickName !== initial.nickName.trim()) patch.nickName = nickName;
  for (const key of PLAIN_KEYS) {
    if (current[key] !== initial[key]) Object.assign(patch, { [key]: current[key] });
  }
  return patch;
}

export function hasProfileChanges(
  initial: ProfileEditFormInput,
  current: ProfileEditFormInput,
): boolean {
  return (
    Object.keys(buildProfilePatch(initial, current)).length > 0 ||
    current.photo !== null ||
    current.removePhoto
  );
}
