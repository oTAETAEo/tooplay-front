/**
 * 가입 프로필 등록에 쓰는 값. 백엔드 enum(member/enums)과 같은 값을 그대로 쓴다.
 * POST /api/v1/auth/signup/complete, POST /api/v1/auth/signup/profile-image/presigned-upload-url
 */

/** 프로필, 운동 활동 공개 범위(백엔드 Scope) */
export const SCOPES = ['PUBLIC', 'FOLLOWER', 'FRIEND', 'PRIVATE'] as const;
export type Scope = (typeof SCOPES)[number];

/** 기록 시작, 종료 위치 숨김 반경(백엔드 GpsHideScope) */
export const GPS_HIDE_SCOPES = [
  'NONE',
  'WITHIN_500M',
  'WITHIN_1KM',
  'WITHIN_3KM',
  'WITHIN_5KM',
] as const;
export type GpsHideScope = (typeof GPS_HIDE_SCOPES)[number];

/** 성별(백엔드 Gender). OTHER가 "선택안함"이다 */
export const GENDERS = ['MAN', 'WOMAN', 'OTHER'] as const;
export type Gender = (typeof GENDERS)[number];

/** 국가 코드(백엔드 country_code, 3자 이하). 서비스 국가만 고른다 */
export const COUNTRIES = ['KR', 'JP'] as const;
export type Country = (typeof COUNTRIES)[number];

/**
 * 소셜 로그인에서 신규 회원(isNewUser)일 때 받은 값. 가입 완료까지 이것으로 본인을 증명한다.
 * 로그인 화면이 실제 소셜 로그인과 연결되면 그 응답에서 채운다.
 */
export type SignupCredentials = {
  userId: number;
  signupTempToken: string;
  /** 소셜 계정 이메일. Apple은 숨긴 이메일이거나 없을 수 있다 */
  email: string | null;
};

/** 앨범에서 고른 사진 중 업로드에 필요한 정보 */
export type PickedPhoto = {
  uri: string;
  fileName: string;
  contentType: string;
  contentLength: number;
};

/** POST /api/v1/auth/signup/profile-image/presigned-upload-url 요청 */
export type SignupProfileImageUploadRequest = {
  userId: number;
  signupTempToken: string;
  fileName: string;
  contentType: string;
  contentLength: number;
};

/** 위 요청의 응답. presignedUrl로 S3에 PUT하고, tmpUrl을 가입 완료 때 profileImg로 보낸다 */
export type SignupProfileImageUploadResponse = {
  presignedUrl: string;
  tmpUrl: string;
};

/** POST /api/v1/auth/signup/complete 요청 */
export type CompleteSignupRequest = {
  userId: number;
  signupTempToken: string;
  nickName: string;
  statusMsg: string | null;
  profileImg: string | null;
  gender: Gender;
  country: Country;
  profileScope: Scope;
  activityScope: Scope;
  gpsHideRangeStart: GpsHideScope;
  gpsHideRangeEnd: GpsHideScope;
};

/** 가입 완료 응답(로그인 응답과 같은 모양). refreshToken은 백엔드 A안 반영 전에는 오지 않는다(ADR-0002) */
export type CompleteSignupResponse = {
  isNewUser: boolean;
  accessToken: string;
  refreshToken?: string | null;
  userId: number;
  email: string | null;
  profileImage: string | null;
};

/** GET /api/v1/users/me/profile/edit, PATCH /api/v1/users/me/profile 응답. 서버 값이 비어 있을 수 있어 null을 받는다 */
export type ProfileEditInfo = {
  nickName: string;
  statusMsg: string | null;
  profileImage: string | null;
  email: string | null;
  isOAuthAccount: boolean;
  gender: Gender | null;
  country: string | null;
  profileScope: Scope | null;
  activityScope: Scope | null;
  gpsHideRangeStart: GpsHideScope | null;
  gpsHideRangeEnd: GpsHideScope | null;
};

/** PATCH /api/v1/users/me/profile 요청. 바뀐 항목만 보낸다 */
export type UpdateProfileRequest = Partial<{
  nickName: string;
  statusMsg: string;
  profileImage: string;
  gender: Gender;
  country: Country;
  profileScope: Scope;
  activityScope: Scope;
  gpsHideRangeStart: GpsHideScope;
  gpsHideRangeEnd: GpsHideScope;
}>;
