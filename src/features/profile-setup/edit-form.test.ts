import { buildProfilePatch, hasProfileChanges, toEditFormValues } from './edit-form';
import type { ProfileEditInfo } from './types';

const info: ProfileEditInfo = {
  nickName: '토플',
  statusMsg: '안녕',
  profileImage: null,
  email: 'a@b.c',
  isOAuthAccount: true,
  gender: 'WOMAN',
  country: 'JP',
  profileScope: 'FOLLOWER',
  activityScope: 'FRIEND',
  gpsHideRangeStart: 'WITHIN_500M',
  gpsHideRangeEnd: 'WITHIN_1KM',
};

const initial = toEditFormValues(info);
const photo = {
  uri: 'file:///a.jpg',
  fileName: 'a.jpg',
  contentType: 'image/jpeg',
  contentLength: 1,
};

describe('toEditFormValues', () => {
  it('서버 값을 그대로 폼에 채운다', () => {
    expect(initial).toEqual({
      nickName: '토플',
      statusMsg: '안녕',
      gender: 'WOMAN',
      country: 'JP',
      profileScope: 'FOLLOWER',
      activityScope: 'FRIEND',
      gpsHideRangeStart: 'WITHIN_500M',
      gpsHideRangeEnd: 'WITHIN_1KM',
      photo: null,
      removePhoto: false,
    });
  });

  it('모르는 국가와 null 값은 기본값으로 채운다', () => {
    const form = toEditFormValues({
      ...info,
      country: 'US',
      gender: null,
      profileScope: null,
      gpsHideRangeEnd: null,
      statusMsg: null,
    });

    expect(form).toMatchObject({
      country: 'KR',
      gender: 'OTHER',
      profileScope: 'PUBLIC',
      gpsHideRangeEnd: 'NONE',
      statusMsg: '',
      photo: null,
      removePhoto: false,
    });
  });
});

describe('buildProfilePatch', () => {
  it('바뀐 항목만 담는다', () => {
    expect(buildProfilePatch(initial, { ...initial, profileScope: 'FRIEND' })).toEqual({
      profileScope: 'FRIEND',
    });
  });

  it('기본값으로 채운 칸은 그대로면 보내지 않는다', () => {
    const filled = toEditFormValues({ ...info, country: 'US' });
    expect(buildProfilePatch(filled, { ...filled })).toEqual({});
  });

  it('닉네임은 trim해서 견주고 보낸다', () => {
    expect(buildProfilePatch(initial, { ...initial, nickName: ' 토플 ' })).toEqual({});
    expect(buildProfilePatch(initial, { ...initial, nickName: ' 새이름 ' })).toEqual({
      nickName: '새이름',
    });
  });

  it('상태 메시지를 지우면 빈 문자열을 보낸다', () => {
    expect(buildProfilePatch(initial, { ...initial, statusMsg: '' })).toEqual({ statusMsg: '' });
  });
});

describe('hasProfileChanges', () => {
  it('바뀐 것이 있을 때만 true', () => {
    expect(hasProfileChanges(initial, { ...initial })).toBe(false);
    expect(hasProfileChanges(initial, { ...initial, photo })).toBe(true);
    expect(hasProfileChanges(initial, { ...initial, removePhoto: true })).toBe(true);
    expect(hasProfileChanges(initial, { ...initial, nickName: ' 토플 ' })).toBe(false);
  });
});
