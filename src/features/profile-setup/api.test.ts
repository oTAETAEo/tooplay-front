import { api } from '@/shared/api/client';
import { uploadFileToUrl } from '@/shared/api/upload';

import {
  completeSignupWithProfile,
  deleteMyProfileImage,
  getProfileEditInfo,
  requestMyProfileImageUpload,
  saveProfileEdit,
  updateMyProfile,
} from './api';
import { toEditFormValues, type ProfileEditFormValues } from './edit-form';
import { ProfilePhotoUploadError } from './submit-error';
import type { ProfileFormValues } from './schemas';
import type { PickedPhoto, ProfileEditInfo, SignupCredentials } from './types';

jest.mock('@/shared/api/client', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('@/shared/api/upload', () => ({ uploadFileToUrl: jest.fn() }));

const post = jest.mocked(api.post);
const upload = jest.mocked(uploadFileToUrl);

const credentials: SignupCredentials = { userId: 7, signupTempToken: 'temp', email: 'a@b.c' };

const form: ProfileFormValues = {
  nickName: '토플',
  statusMsg: '',
  gender: 'WOMAN',
  country: 'JP',
  profileScope: 'FOLLOWER',
  activityScope: 'FRIEND',
  gpsHideRangeStart: 'WITHIN_500M',
  gpsHideRangeEnd: 'WITHIN_1KM',
  photo: null,
};

const loginResponse = {
  isNewUser: false,
  accessToken: 'access',
  userId: 7,
  email: 'a@b.c',
  profileImage: null,
};

describe('completeSignupWithProfile', () => {
  beforeEach(() => jest.clearAllMocks());

  it('사진이 없으면 가입 완료만 부르고, 빈 상태 메시지는 null로 보낸다', async () => {
    post.mockResolvedValueOnce(loginResponse);

    await expect(completeSignupWithProfile(credentials, form)).resolves.toBe(loginResponse);

    expect(upload).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      '/api/v1/auth/signup/complete',
      {
        userId: 7,
        signupTempToken: 'temp',
        nickName: '토플',
        statusMsg: null,
        profileImg: null,
        gender: 'WOMAN',
        country: 'JP',
        profileScope: 'FOLLOWER',
        activityScope: 'FRIEND',
        gpsHideRangeStart: 'WITHIN_500M',
        gpsHideRangeEnd: 'WITHIN_1KM',
      },
      { skipAuth: true },
    );
  });

  it('사진이 있으면 업로드 주소를 받아 올린 뒤, tmpUrl을 profileImg로 보낸다', async () => {
    post
      .mockResolvedValueOnce({ presignedUrl: 'https://s3/put', tmpUrl: 'https://s3/tmp/x.jpg' })
      .mockResolvedValueOnce(loginResponse);
    upload.mockResolvedValueOnce(undefined);
    const photo = {
      uri: 'file:///a.jpg',
      fileName: 'a.jpg',
      contentType: 'image/jpeg',
      contentLength: 100,
    };

    await completeSignupWithProfile(credentials, { ...form, statusMsg: '안녕', photo });

    expect(post).toHaveBeenNthCalledWith(
      1,
      '/api/v1/auth/signup/profile-image/presigned-upload-url',
      {
        userId: 7,
        signupTempToken: 'temp',
        fileName: 'a.jpg',
        contentType: 'image/jpeg',
        contentLength: 100,
      },
      { skipAuth: true },
    );
    expect(upload).toHaveBeenCalledWith('https://s3/put', photo);
    expect(post).toHaveBeenNthCalledWith(
      2,
      '/api/v1/auth/signup/complete',
      expect.objectContaining({ statusMsg: '안녕', profileImg: 'https://s3/tmp/x.jpg' }),
      { skipAuth: true },
    );
  });

  const photo = {
    uri: 'file:///a.jpg',
    fileName: 'a.jpg',
    contentType: 'image/jpeg',
    contentLength: 100,
  };

  it('S3 업로드가 실패하면 가입 완료를 부르지 않고, 사진 단계 실패로 알린다', async () => {
    const cause = new Error('upload failed');
    post.mockResolvedValueOnce({ presignedUrl: 'https://s3/put', tmpUrl: 'https://s3/tmp/x.jpg' });
    upload.mockRejectedValueOnce(cause);

    const error = await completeSignupWithProfile(credentials, { ...form, photo }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ProfilePhotoUploadError);
    expect((error as ProfilePhotoUploadError).reason).toBe(cause);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('업로드 주소를 받지 못해도 사진 단계 실패로 알린다', async () => {
    const cause = new Error('presign failed');
    post.mockRejectedValueOnce(cause);

    const error = await completeSignupWithProfile(credentials, { ...form, photo }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ProfilePhotoUploadError);
    expect((error as ProfilePhotoUploadError).reason).toBe(cause);
    expect(upload).not.toHaveBeenCalled();
  });

  it('가입 완료 단계의 실패는 받은 에러 그대로 던진다', async () => {
    const cause = new Error('complete failed');
    post.mockRejectedValueOnce(cause);

    await expect(completeSignupWithProfile(credentials, form)).rejects.toBe(cause);
  });
});

describe('프로필 편집 API', () => {
  const editInfo: ProfileEditInfo = {
    nickName: '토플',
    statusMsg: null,
    profileImage: 'https://img/old.jpg',
    email: null,
    isOAuthAccount: true,
    gender: 'OTHER',
    country: 'KR',
    profileScope: 'PUBLIC',
    activityScope: 'PUBLIC',
    gpsHideRangeStart: 'NONE',
    gpsHideRangeEnd: 'NONE',
  };
  const initial = toEditFormValues(editInfo);
  const edited = (patch: Partial<ProfileEditFormValues>): ProfileEditFormValues => ({
    ...initial,
    ...patch,
  });
  const photo: PickedPhoto = {
    uri: 'file:///a.jpg',
    fileName: 'a.jpg',
    contentType: 'image/jpeg',
    contentLength: 10,
  };
  const patched = { ...editInfo, nickName: '새이름' };
  const deleted = { ...editInfo, profileImage: null };

  beforeEach(() => jest.clearAllMocks());

  it('요청 경로와 본문', async () => {
    jest.mocked(api.get).mockResolvedValueOnce(editInfo);
    jest.mocked(api.patch).mockResolvedValueOnce(editInfo);
    jest.mocked(api.delete).mockResolvedValueOnce(editInfo);
    post.mockResolvedValueOnce({ presignedUrl: 'p', tmpUrl: 't' });

    await getProfileEditInfo();
    await updateMyProfile({ nickName: 'x' });
    await deleteMyProfileImage();
    await requestMyProfileImageUpload(photo);

    expect(api.get).toHaveBeenCalledWith('/api/v1/users/me/profile/edit');
    expect(api.patch).toHaveBeenCalledWith('/api/v1/users/me/profile', { nickName: 'x' });
    expect(api.delete).toHaveBeenCalledWith('/api/v1/users/me/profile-image');
    expect(post).toHaveBeenCalledWith('/api/v1/users/me/profile-image/presigned-upload-url', {
      fileName: 'a.jpg',
      contentType: 'image/jpeg',
      contentLength: 10,
    });
  });

  it('새 사진은 올린 뒤 tmpUrl을 profileImage로 보낸다', async () => {
    post.mockResolvedValueOnce({ presignedUrl: 'put-url', tmpUrl: 'tmp-url' });
    upload.mockResolvedValueOnce(undefined);
    jest.mocked(api.patch).mockResolvedValueOnce(patched);

    await expect(saveProfileEdit(initial, edited({ photo }), true)).resolves.toBe(patched);

    expect(upload).toHaveBeenCalledWith('put-url', photo);
    expect(upload.mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(api.patch).mock.invocationCallOrder[0],
    );
    expect(api.patch).toHaveBeenCalledWith('/api/v1/users/me/profile', {
      profileImage: 'tmp-url',
    });
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('사진을 내리면 DELETE만 부른다', async () => {
    jest.mocked(api.delete).mockResolvedValueOnce(deleted);

    await expect(saveProfileEdit(initial, edited({ removePhoto: true }), true)).resolves.toBe(
      deleted,
    );

    expect(api.delete).toHaveBeenCalledTimes(1);
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('사진을 내리고 닉네임도 바꾸면 DELETE 다음 PATCH', async () => {
    jest.mocked(api.delete).mockResolvedValueOnce(deleted);
    jest.mocked(api.patch).mockResolvedValueOnce(patched);

    await expect(
      saveProfileEdit(initial, edited({ removePhoto: true, nickName: '새이름' }), true),
    ).resolves.toBe(patched);

    expect(jest.mocked(api.delete).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(api.patch).mock.invocationCallOrder[0],
    );
  });

  it('내렸다가 새 사진을 고르면 DELETE 없이 올린다', async () => {
    post.mockResolvedValueOnce({ presignedUrl: 'put-url', tmpUrl: 'tmp-url' });
    jest.mocked(api.patch).mockResolvedValueOnce(patched);

    await saveProfileEdit(initial, edited({ removePhoto: true, photo }), true);

    expect(api.delete).not.toHaveBeenCalled();
    expect(api.patch).toHaveBeenCalledTimes(1);
  });

  it('원래 사진이 없으면 내려도 DELETE를 부르지 않는다', async () => {
    await expect(
      saveProfileEdit(initial, edited({ removePhoto: true }), false),
    ).resolves.toBeNull();

    expect(api.delete).not.toHaveBeenCalled();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('사진 단계에서 실패하면 ProfilePhotoUploadError', async () => {
    post.mockResolvedValueOnce({ presignedUrl: 'put-url', tmpUrl: 'tmp-url' });
    upload.mockRejectedValueOnce(new Error('s3'));

    await expect(saveProfileEdit(initial, edited({ photo }), true)).rejects.toBeInstanceOf(
      ProfilePhotoUploadError,
    );
    expect(api.patch).not.toHaveBeenCalled();
  });
});
