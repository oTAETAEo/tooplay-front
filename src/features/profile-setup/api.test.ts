import { api } from '@/shared/api/client';
import { uploadFileToUrl } from '@/shared/api/upload';

import { completeSignupWithProfile } from './api';
import { ProfilePhotoUploadError } from './submit-error';
import type { ProfileFormValues } from './schemas';
import type { SignupCredentials } from './types';

jest.mock('@/shared/api/client', () => ({ api: { post: jest.fn() } }));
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
