# 남의 팔로워·팔로잉·친구 목록, 목록에서 프로필 열기

상태: 승인됨 (2026-12-12)

## 왜

내 프로필에서는 숫자를 눌러 목록을 볼 수 있다([2026-12-12-follow-lists-design.md](2026-12-12-follow-lists-design.md)). 남의 프로필([2026-12-12-user-profile-design.md](2026-12-12-user-profile-design.md))에서도 인스타그램처럼 그 사람의 목록을 보고, 목록의 사람을 눌러 그 사람의 프로필로 넘어가고 싶다.

## 목표

1. 남의 프로필에서 팔로워·팔로잉·친구 숫자를 누르면 그 사람의 목록이 열린다.
   - 탭 세 장, 숫자, 검색은 내 목록과 같다.
   - X는 없다.
2. 목록(내 목록, 남의 목록 모두)의 줄을 누르면 그 사람의 프로필이 탭 위에 쌓인다.
   - 나를 누르면 내 프로필이 열린다(`openProfile`이 고른다).

## 하지 않는 것

- 남의 목록 줄의 팔로우 버튼
- 남의 프로필 격자 v2: 백엔드에 요청했다. 경로와 모양은 그대로 둔다.
- 차단, 신고

## 방법

- **고른 방법:** 내 목록 화면(`FollowsScreen`)을 그대로 쓰고 "누구의 목록인지"(`userId`, 없으면 나)만 넘긴다.
- **버린 방법:** 남의 목록 화면을 따로 만드는 방법. 탭, 검색, 페이지 넘김이 두 벌이 된다.

## 정한 것

### 경로

- 남의 목록은 `app/user/[userId]/follows.tsx`(`?tab=`)에 둔다.
  - 그래서 `app/user/[userId].tsx`를 `app/user/[userId]/index.tsx`로 옮긴다.
  - 이 화면도 탭을 옆으로 넘기니 화면 전체 뒤로 가기를 끈다(`fullScreenGestureEnabled: false`). 오른쪽에서 밀려 들어오는 것은 프로필과 같다.
- 라우트의 id가 내 id면 내 목록(X 있음)을 보인다.
- 내 목록 `app/follows.tsx`는 그대로다.

### API

- 남의 목록은 `GET /api/v1/users/{userId}/{followers|followings|friends}?keyword&cursor&size`를 쓴다.
  - 목록 이름이 `members`다. 내 목록은 탭 이름(`followers` 등)이다.
  - 커서가 문자열(Base64)이다. 내 목록은 숫자다.
  - 이 차이는 `features/follows/api.ts`에서 맞춘다. 커서는 해석하지 않고 그대로 넘긴다.
- 볼 수 없는 계정이면 403 `MEMBER_005`가 온다. 에러 문구 파일에 "볼 수 없는 계정이에요"로 추가한다. 백엔드 격자 v2도 같은 코드를 쓰기로 했다.

### 머리(제목, 숫자)

- 내 목록이면 내 정보(`shared/api/me`)를 쓴다.
- 남의 목록이면 `GET /api/v1/users/{userId}`를 쓴다.
- 목록 기능은 프로필 기능을 import할 수 없다. 그래서 이 API와 타입(`UserProfile`, `RelationshipStatus`, `ProfileScope`)과 쿼리 키를 `shared/api/user.ts`로 올린다.
  - 프로필 기능은 그것을 다시 내보내 지금처럼 쓴다.
  - 쿼리 키가 같아서, 프로필에서 열면 머리가 바로 보인다.

### 볼 수 없는 계정

- `canViewProfileContents`가 false면 남의 프로필의 숫자를 누를 수 없다(인스타그램 비공개 계정과 같다).
- 그래도 403이 오면(공개 범위가 그사이 바뀐 경우) 목록 자리에 에러 화면이 문구와 함께 보인다.

## Claude가 정한 것

- 경로 이름 `user/[userId]/follows`
- 남의 목록에서도 검색을 둔다. API가 `keyword`를 받는다.
- 빈 목록 문구는 내 목록과 같은 것을 쓴다("아직 팔로워가 없어요" 등).
- 줄을 누를 때 키보드를 내린다.
