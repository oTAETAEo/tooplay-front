# 팔로워·팔로잉·친구 목록 설계

- 날짜: 2026-12-12
- 시안: 사용자가 준 인스타그램 팔로워 화면 캡처(2026-12-12). 없는 기능은 빼고, '구독' 탭 자리에 친구를 둔다
- 상태: 승인됨 (2026-12-12)

## 왜 만드나

내 프로필 머리에 팔로워, 팔로잉, 친구 숫자가 있지만 눌러도 아무 일이 없다. 숫자를 누르면 그 사람들을 보고, 원하지 않는 관계는 그 자리에서 정리할 수 있어야 한다.

## 목표

```
 <            TaeTae                ← 내 닉네임 (@아이디 값은 API에 없다)
 191 팔로워 │ 253 팔로잉 │ 12 친구     ← 누른 숫자의 탭으로 열린다. 지금 탭은 검은 글자 + 밑줄
 ━━━━━━━
 [🔍 닉네임 검색            ]
 (사진) ssamluvu_                ✕  ← X는 팔로워, 팔로잉 탭에만
        상태 메시지
```

1. 프로필 머리의 팔로워, 팔로잉, 친구 숫자를 누르면 이 화면이 그 탭으로 열린다. 운동기록 숫자는 그대로 둔다.
2. 머리: 뒤로 가기(`chevronLeft`), 가운데에 내 닉네임(`useMyProfile`).
3. 탭 세 개: "숫자 + 이름표". 숫자는 `useMyProfile`의 `followerCount`, `followingCount`, `friendCount`. 지금 탭은 `text`, 나머지는 `textSecondary`이고, 지금 탭 아래에 검은 밑줄, 탭 줄 아래에 옅은 구분선을 둔다. 탭을 눌러도 바뀌고 옆으로 밀어도 바뀐다. 밑줄은 손가락을 따라 움직인다.
4. 검색창: 탭마다 따로 둔다. 둥근 회색 바탕에 돋보기와 "닉네임 검색". 입력이 멈추고 잠시 뒤에 서버 `keyword`로 다시 받는다.
5. 줄: 사진(원), 오른쪽에 닉네임, 그 아래 상태 메시지(시안의 실명 자리. 실명 값이 없다). 상태 메시지가 없으면 닉네임 한 줄만 보인다. 팔로워, 팔로잉 탭은 오른쪽 끝에 X.
6. X를 누르면 확인 창을 띄운다. 팔로워 탭은 "팔로워 삭제", 팔로잉 탭은 "팔로우 취소". 확인하면 그 줄을 목록에서 바로 빼고, 내 프로필 숫자(`me`)와 세 목록을 다시 받는다. 실패하면 줄을 되돌리고 에러 토스트.
7. 줄을 눌러도 아무 일이 없다(다른 사람 프로필 화면이 아직 없다).
8. 끝에 가까워지면 다음 페이지를 받고, 당기면 그 탭을 새로 받는다. 비어 있으면 탭마다 빈 화면 문구(검색 중이면 "검색 결과 없음"), 로딩과 에러는 공용 컴포넌트.

## 하지 않는 것

- 시안의 오른쪽 위 사람 추가 아이콘(사용자 찾기 화면이 없다), "카테고리"(교류가 적은 계정, 비활성화된 계정. 데이터가 없다), "정렬 기준"(API에 정렬 값이 없다), "메시지 보내기" 버튼(DM이 없다), 사진 둘레의 스토리 링(스토리가 없다).
- 친구 탭의 X. 친구를 끊는 동작은 이번에 넣지 않는다(사용자 결정).
- 다른 사람의 팔로워·팔로잉 목록(`/users/{userId}/...` API는 있다), 맞팔로우 버튼.

## 백엔드

| 쓰는 곳       | API                                                   | 비고                                |
| ------------- | ----------------------------------------------------- | ----------------------------------- |
| 머리, 탭 숫자 | `GET /api/v1/users/me`                                | 프로필 탭과 같은 쿼리               |
| 팔로워 탭     | `GET /api/v1/users/me/followers?keyword&cursor&size`  | `data.followers`                    |
| 팔로잉 탭     | `GET /api/v1/users/me/followings?keyword&cursor&size` | `data.followings`                   |
| 친구 탭       | `GET /api/v1/users/me/friends?keyword&cursor&size`    | `data.friends`                      |
| 팔로잉 X      | `DELETE /api/v1/users/{targetUserId}/unfollow`        | 있음                                |
| 팔로워 X      | `DELETE /api/v1/users/me/followers/{followerId}`      | 요청해 추가됨(2026-12-12 개발 서버) |

한 줄: `{ userId, nickName, profileImage, statusMsg, followStatus }`. 커서는 숫자(Relationship id)지만 해석하지 않고 받은 `nextCursor`를 그대로 넘기고, 끝은 `hasNext`로 판단한다. 목록 이름(`followers`, `followings`, `friends`)이 API마다 달라 `api.ts`에서 `items`로 맞춘다.

팔로워 삭제 API 요청안: 응답 `data: { followerId }`, 상대가 나를 언팔로우한 것과 같은 결과(내 `followerCount`, 상대 `followingCount` 감소, 친구였다면 친구도 풀림), 상대가 내 팔로워가 아니면 에러 코드. 백엔드가 이 모양대로 개발 서버에 올렸다(2026-12-12, 응답 `data.followerId`, 에러는 401·404).

## 접근 방식

- **고름: React Native 기본 가로 목록(`FlatList horizontal pagingEnabled`)에 탭 세 장.** 새 패키지가 없어 실기기 앱을 다시 빌드하지 않아도 되고, 쇽과 글 상세 사진 넘기기와 넘기는 느낌이 같다.
- `react-native-pager-view`: iOS 기본 페이지 넘김이라 감촉이 가장 자연스럽지만, 네이티브 패키지라 다시 빌드해야 하고 테스트용 가짜 모듈이 필요하다.
- 눌러서만 바꾸기: 가장 단순하지만 옆으로 미는 동작이 없어 시안과 느낌이 다르다.

## 구조 (빌더에게 맡김)

- 새 기능 폴더 `features/follows/`(`follows-screen.tsx`, `components/`, `api.ts`, `queries.ts`, `types.ts`). 라우트는 `app/follows.tsx`(`?tab=followers|followings|friends`, 로그인 안쪽). 프로필 화면은 경로 문자열로 연다(기능끼리 import하지 않는다).
- 쿼리 키는 탭과 검색어를 함께 담는다. X는 `useMutation`으로, 성공하거나 실패하면 `follows` 전체와 `me`를 다시 받는다.
- 아이콘 `close`(Material Symbols)를 `icon.tsx`에 추가한다. 문구는 `follows.json`(ko, ja).
- 색은 토큰만: 지금 탭 글자와 밑줄 `text`, 나머지 탭 `textSecondary`, 구분선 `border`, 검색창 바탕 `secondaryButton`, X `text`.
