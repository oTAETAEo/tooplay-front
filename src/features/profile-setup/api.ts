import { api } from '@/shared/api/client';
import { uploadFileToUrl } from '@/shared/api/upload';

import type { ProfileEditFormInput, ProfileEditFormValues } from './edit-form';
import { buildProfilePatch } from './edit-form';
import type { ProfileFormValues } from './schemas';
import { ProfilePhotoUploadError } from './submit-error';
import type {
  CompleteSignupRequest,
  CompleteSignupResponse,
  PickedPhoto,
  ProfileEditInfo,
  SignupCredentials,
  SignupProfileImageUploadRequest,
  SignupProfileImageUploadResponse,
  UpdateProfileRequest,
} from './types';

/** 가입 중(PENDING) 회원의 프로필 사진 업로드 주소를 받는다. 로그인 전이라 토큰 없이 보낸다. */
export function requestSignupProfileImageUpload(
  credentials: SignupCredentials,
  photo: PickedPhoto,
) {
  return api.post<SignupProfileImageUploadResponse>(
    '/api/v1/auth/signup/profile-image/presigned-upload-url',
    {
      userId: credentials.userId,
      signupTempToken: credentials.signupTempToken,
      fileName: photo.fileName,
      contentType: photo.contentType,
      contentLength: photo.contentLength,
    } satisfies SignupProfileImageUploadRequest,
    { skipAuth: true },
  );
}

/** 프로필을 저장하고 가입을 끝낸다. 응답은 로그인 응답과 같다(액세스 토큰 포함). */
export function completeSignup(request: CompleteSignupRequest) {
  return api.post<CompleteSignupResponse>('/api/v1/auth/signup/complete', request, {
    skipAuth: true,
  });
}

/**
 * 사진이 있으면 업로드 주소를 받아 S3에 올린 뒤, 받은 임시 주소(tmpUrl)를 실어 가입을 끝낸다.
 * 서버가 가입 완료 때 임시 사진을 정식 위치로 옮긴다.
 * 사진 단계에서 실패하면 `ProfilePhotoUploadError`로 감싸 던진다(화면이 사진 아래에 알린다).
 */
export async function completeSignupWithProfile(
  credentials: SignupCredentials,
  form: ProfileFormValues,
) {
  let profileImg: string | null = null;
  if (form.photo) {
    try {
      const { presignedUrl, tmpUrl } = await requestSignupProfileImageUpload(
        credentials,
        form.photo,
      );
      await uploadFileToUrl(presignedUrl, form.photo);
      profileImg = tmpUrl;
    } catch (error) {
      throw new ProfilePhotoUploadError(error);
    }
  }

  return completeSignup({
    userId: credentials.userId,
    signupTempToken: credentials.signupTempToken,
    nickName: form.nickName,
    statusMsg: form.statusMsg.trim() === '' ? null : form.statusMsg,
    profileImg,
    gender: form.gender,
    country: form.country,
    profileScope: form.profileScope,
    activityScope: form.activityScope,
    gpsHideRangeStart: form.gpsHideRangeStart,
    gpsHideRangeEnd: form.gpsHideRangeEnd,
  });
}

/** 편집 화면에 채울 내 프로필 */
export function getProfileEditInfo() {
  return api.get<ProfileEditInfo>('/api/v1/users/me/profile/edit');
}

/** 바뀐 항목만 보낸다. 응답은 편집 정보와 같은 모양이다 */
export function updateMyProfile(body: UpdateProfileRequest) {
  return api.patch<ProfileEditInfo>('/api/v1/users/me/profile', body);
}

/** 프로필 사진을 내린다(기본 사진으로) */
export function deleteMyProfileImage() {
  return api.delete<ProfileEditInfo>('/api/v1/users/me/profile-image');
}

/** 로그인한 회원의 프로필 사진 업로드 주소를 받는다 */
export function requestMyProfileImageUpload(photo: PickedPhoto) {
  return api.post<SignupProfileImageUploadResponse>(
    '/api/v1/users/me/profile-image/presigned-upload-url',
    {
      fileName: photo.fileName,
      contentType: photo.contentType,
      contentLength: photo.contentLength,
    },
  );
}

/**
 * 프로필 편집을 저장한다. 순서는 (1) 새 사진 업로드 (2) 사진 내리기 (3) 바뀐 항목 PATCH.
 * 새 사진을 고르면 내리기는 건너뛴다(올린 사진이 덮어쓴다). 원래 사진이 없으면 내릴 것도 없다.
 * 사진 단계에서 실패하면 `ProfilePhotoUploadError`로 감싸 던진다.
 * 보낼 것이 없으면 요청 없이 `null`.
 */
export async function saveProfileEdit(
  initial: ProfileEditFormInput,
  form: ProfileEditFormValues,
  hadImage: boolean,
): Promise<ProfileEditInfo | null> {
  const patch = buildProfilePatch(initial, form);
  let result: ProfileEditInfo | null = null;

  if (form.photo) {
    try {
      const { presignedUrl, tmpUrl } = await requestMyProfileImageUpload(form.photo);
      await uploadFileToUrl(presignedUrl, form.photo);
      patch.profileImage = tmpUrl;
    } catch (error) {
      throw new ProfilePhotoUploadError(error);
    }
  } else if (form.removePhoto && hadImage) {
    result = await deleteMyProfileImage();
  }

  if (Object.keys(patch).length > 0) result = await updateMyProfile(patch);
  return result;
}
