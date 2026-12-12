/** 목록 화면의 탭. 라우트 파라미터 `?tab=`과 같은 이름이다 */
export type FollowTab = 'followers' | 'followings' | 'friends';

/** 화면에 놓이는 순서 */
export const FOLLOW_TABS: readonly FollowTab[] = ['followers', 'followings', 'friends'];

/** 라우트 파라미터를 탭으로 바꾼다. 모르는 값이면 팔로워 탭 */
export function toFollowTab(value: unknown): FollowTab {
  return FOLLOW_TABS.find((tab) => tab === value) ?? 'followers';
}

/** 누구의 목록인지. 'me'면 내 목록(X로 정리할 수 있다), 숫자면 그 회원의 목록 */
export type FollowOwner = 'me' | number;

/** 서버가 만든 커서. 내 목록은 숫자, 남의 목록은 Base64 문자열이다. 해석하지 않고 그대로 넘긴다 */
export type FollowCursor = number | string;

/** 그 사람과 나의 관계 */
export type FollowStatus = 'NONE' | 'FOLLOWING' | 'FRIEND';

/** 팔로워·팔로잉·친구 목록의 한 줄(GET /api/v1/users/{me|userId}/{followers|followings|friends}) */
export type FollowUser = {
  userId: number;
  nickName: string;
  profileImage: string | null;
  statusMsg: string | null;
  followStatus: FollowStatus;
};

export type FollowPage = {
  items: FollowUser[];
  nextCursor: FollowCursor | null;
  hasNext: boolean;
};
