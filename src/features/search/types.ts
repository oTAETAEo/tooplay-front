export type FollowStatus = 'NONE' | 'FOLLOWING' | 'FRIEND';

export type SearchUser = {
  userId: number;
  nickName: string;
  profileImage: string | null;
  statusMsg: string | null;
  followStatus: FollowStatus;
};

/** 사람 검색 결과 한 쪽. 커서는 숫자다. */
export type UserSearchPage = {
  users: SearchUser[];
  nextCursor: number | null;
  hasNext: boolean;
};

/** 최근 검색 한 줄. 사람(USER)을 눌러 본 기록이거나 검색어(KEYWORD)다. */
export type RecentSearch = { recentId: number; searchedAt: string } & (
  { type: 'USER'; user: SearchUser } | { type: 'KEYWORD'; keyword: string }
);

/** 커서는 해석하지 않고 받은 문자열을 그대로 넘긴다. */
export type RecentSearchPage = {
  items: RecentSearch[];
  nextCursor: string | null;
  hasNext: boolean;
};

export type NewRecentSearch =
  { type: 'USER'; userId: number } | { type: 'KEYWORD'; keyword: string };
