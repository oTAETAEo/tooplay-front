import { profileFormSchema, type ProfileFormValues } from './schemas';

const valid: ProfileFormValues = {
  nickName: '제동은옵션',
  statusMsg: '',
  gender: 'OTHER',
  country: 'KR',
  profileScope: 'PUBLIC',
  activityScope: 'PUBLIC',
  gpsHideRangeStart: 'NONE',
  gpsHideRangeEnd: 'NONE',
  photo: null,
};

function firstIssue(values: Partial<ProfileFormValues>) {
  const result = profileFormSchema.safeParse({ ...valid, ...values });
  return result.success ? null : result.error.issues[0];
}

describe('profileFormSchema', () => {
  it('기본값과 닉네임만 있으면 통과한다', () => {
    expect(profileFormSchema.safeParse(valid).success).toBe(true);
  });

  it('성별 null은 통과하지 않는다', () => {
    expect(profileFormSchema.safeParse({ ...valid, gender: null }).success).toBe(false);
  });

  it('닉네임이 비었거나 공백뿐이면 nickNameRequired 에러다', () => {
    expect(firstIssue({ nickName: '' })).toMatchObject({
      path: ['nickName'],
      message: 'nickNameRequired',
    });
    expect(firstIssue({ nickName: '   ' })?.message).toBe('nickNameRequired');
  });

  it('닉네임은 앞뒤 공백을 빼고 12자까지다(백엔드 @Size(max = 12))', () => {
    expect(firstIssue({ nickName: '가'.repeat(12) })).toBeNull();
    expect(firstIssue({ nickName: ` ${'가'.repeat(12)} ` })).toBeNull();
    expect(firstIssue({ nickName: '가'.repeat(13) })).toMatchObject({
      path: ['nickName'],
      message: 'nickNameTooLong',
    });
  });

  it('닉네임의 앞뒤 공백은 지워서 돌려준다', () => {
    const result = profileFormSchema.parse({ ...valid, nickName: '  토플  ' });
    expect(result.nickName).toBe('토플');
  });

  it('상태 메시지는 30자까지다(백엔드 @Size(max = 30))', () => {
    expect(firstIssue({ statusMsg: '가'.repeat(30) })).toBeNull();
    expect(firstIssue({ statusMsg: '가'.repeat(31) })).toMatchObject({
      path: ['statusMsg'],
      message: 'statusMsgTooLong',
    });
  });

  it('백엔드에 없는 값은 막는다', () => {
    expect(firstIssue({ profileScope: 'EVERYONE' as never })?.path).toEqual(['profileScope']);
    expect(firstIssue({ gpsHideRangeEnd: 'WITHIN_2KM' as never })?.path).toEqual([
      'gpsHideRangeEnd',
    ]);
    expect(firstIssue({ country: 'US' as never })?.path).toEqual(['country']);
  });
});
