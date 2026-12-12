# 검색 탭: 공개 쇽 둘러보기, 최근 검색, 검색 결과, 이어 보기

상태: 승인됨 (2026-12-12)

## 왜

탭 바의 검색 탭은 아직 "준비 중" 화면이다. 인스타그램 검색 탭처럼 들어가자마자 다른 사람들의 쇽을 둘러보고, 사람이나 쇽을 찾을 수 있게 한다. 둘러보기에는 **공개된 쇽만** 보인다(사용자 결정).

시안: [search-mockup.png](../../design/search-mockup.png)(첫 화면), [search-recent-mockup.png](../../design/search-recent-mockup.png)(검색창을 누른 뒤). 인스타그램 화면을 캡처한 참고 시안이라 360×800 Figma 프레임이 아니다. 비율과 배치만 따른다.

## 목표

1. 검색 탭 첫 화면: 위에 검색창과 북마크 아이콘, 아래에 공개 쇽 3열 격자(최신순). 끝에 닿으면 다음 페이지를 붙인다. 당겨서 새로고침.
2. 검색창을 누르면 격자 자리에 **최근 검색**이 보이고, 검색창 오른쪽에 "취소"가 생긴다.
3. 글자를 치면 최근 검색 자리에 **계정 결과**가 보인다. 키보드의 검색 버튼을 누르면 그 검색어의 **쇽 결과 격자**를 보인다.
4. 격자(둘러보기, 쇽 결과)의 칸을 누르면 쇽 탭처럼 꽉 찬 화면이 열리고, 위아래로 넘기면 **격자 순서대로 이어서** 본다(인스타그램 둘러보기).
5. 최근 검색은 **서버에 저장**한다(사용자 결정). 지금의 팔로우 관계가 항상 맞게 보이고, 기기를 바꿔도 남는다.
6. 없는 API는 백엔드에 보낼 요청 프롬프트로 정리한다.

## 하지 않는 것

- 북마크(저장한 글): 저장 기능과 API가 없다. 아이콘만 두고 누르면 "준비 중" 토스트를 보인다.
- 인기순, 맞춤 추천 정렬: 최신순만 한다(사용자 결정).
- 검색 결과의 탭 나누기(인기, 계정, 태그, 장소 등)
- 프로필 사진의 스토리 테두리(시안의 무지개 테두리). 스토리 기능이 없다.
- 시안의 칸 크기 섞기(인스타그램의 큰 칸): 시안도 모든 칸이 같은 크기다.

## 방법

넘겨 보기 화면에 필요한 재생, 좋아요, 댓글 조각은 `features/shok`에 있고, 격자는 새 `features/search`에 둔다. 기능끼리는 import할 수 없다.

- **고른 방법(사용자 결정):** 격자 목록 API(둘러보기, 쇽 검색)와 쿼리 키, 목록 훅을 `shared/api`로 올린다. 넘겨 보기 화면은 `features/shok`에 두고 격자와 **같은 캐시**를 읽는다. 글 내용(작성자, 미디어 전부, 좋아요 수)은 지금 글과 앞뒤 글만 `GET /api/v1/post/shok/{postId}`로 받는다.
  - 남의 프로필 머리 API를 `shared/api/user.ts`로 올려 팔로우 목록과 같은 키로 쓴 것과 같은 방식이다.
  - 순서가 격자와 같고, 넘겨 보기에서 다음 페이지를 받으면 격자에도 붙는다.
  - 백엔드에 더 요청할 것이 없다. 넘길 때 글 내용을 받는 동안 썸네일이 잠깐 보일 수 있다(앞뒤 글을 미리 받아 거의 안 보인다).
- **버린 방법 1:** 둘러보기 API가 칸마다 글 전체를 주게 한다. 격자 한 페이지가 무거워지고, 이미 있는 쇽 검색 API도 바꿔야 한다.
- **버린 방법 2:** 쇽 재생 조각을 `shared/ui`로 옮기고 넘겨 보기를 검색 기능에 둔다. 조각들이 쇽 목록 캐시를 고치는 로직과 묶여 있어 옮길 것이 가장 많고 쇽 탭을 망가뜨릴 위험이 크다.

## 정한 것

### 백엔드 API

이미 있는 것(테스트 서버 `/v3/api-docs`에서 확인):

| API                                                    | 쓰는 곳                                                                                                                                         |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/users/search?keyword&cursor&size`         | 계정 결과. 줄마다 `userId, nickName, profileImage, statusMsg, followStatus(NONE/FOLLOWING/FRIEND)`. 커서는 숫자(회원 uid), `nextCursor/hasNext` |
| `GET /api/v1/post/shok/search?keyword&cursor&size`     | 쇽 결과 격자. 공개 쇽의 제목·태그 검색, 최신순, 칸마다 `postId`와 대표 미디어 1개(`mediaId, type, previewUrl, videoUrl`). 커서는 Base64 문자열 |
| `GET /api/v1/post/shok/{postId}`                       | 넘겨 보기의 글 한 장. 쇽 피드 글(`ShokPost`)과 같은 모양                                                                                       |
| `POST /api/v1/post/{postId}/view`                      | 조회수 올리기(글 상세가 이미 쓴다)                                                                                                              |

새로 요청하는 것(백엔드가 만들 때까지 화면은 에러를 보인다. 아래 "백엔드보다 먼저 만들기" 참고):

1. **둘러보기** `GET /api/v1/post/shok/explore?cursor&size`
   - 대상은 쇽 피드와 같다: `activityScope=PUBLIC`, `shokVisibility=true`, 처리가 끝난(READY) 미디어 1개 이상, 차단 관계 작성자 제외.
   - 최신순(postId 내림차순). 커서는 Base64 문자열, `nextCursor`(마지막이면 null), `hasNext`.
   - 응답 모양은 쇽 검색과 같게: `{ posts: [{ postId, previewMedia: { mediaId, type, previewUrl, videoUrl }, viewCount }], nextCursor, hasNext }`.
2. **쇽 검색 응답에 `viewCount` 추가.** 결과 격자도 둘러보기와 같은 칸으로 그린다.
3. **최근 검색** 네 가지
   - `GET /api/v1/search/recent?cursor&size`: 최근에 검색한 순. `{ items: [...], nextCursor, hasNext }`.
     - 줄마다 `recentId`, `type`(`USER` | `KEYWORD`), `searchedAt`(UTC).
     - `USER`면 `user: { userId, nickName, profileImage, statusMsg, followStatus }`. `followStatus`는 저장할 때가 아니라 **지금** 관계다.
     - `KEYWORD`면 `keyword`.
     - 탈퇴했거나 차단 관계인 회원 줄은 빼고 준다.
   - `POST /api/v1/search/recent` 본문 `{ type: 'USER', userId }` 또는 `{ type: 'KEYWORD', keyword }`. 같은 항목이 있으면 새로 쌓지 않고 맨 위로 올린다. 회원당 50개를 넘으면 오래된 것부터 지운다.
   - `DELETE /api/v1/search/recent/{recentId}`: 줄 하나 지우기.
   - `DELETE /api/v1/search/recent`: 모두 지우기.

요청 프롬프트는 구현 끝에 따로 써서 사용자에게 준다.

### 화면 상태(검색 탭 한 화면 안에서 바뀐다)

```
[둘러보기] ──검색창 누름──▶ [최근 검색] ──글자 입력──▶ [계정 결과]
    ▲                          │  ▲                        │
    └──────── 취소 ────────────┘  └──── 글자 모두 지움 ────┘
                                                            │ 키보드 검색 버튼
                                                            ▼
                                [쇽 결과 격자] ──검색창 누름──▶ [계정 결과](검색어 그대로)
```

- **취소**: 검색어를 비우고 키보드를 내리고 둘러보기로 돌아간다. 어느 상태에서든 같다.
- **쇽 결과 격자**에서는 검색창에 검색어가 남고 "취소"도 남는다.
- 검색 탭을 다시 누르면(이미 검색 탭일 때) 둘러보기로 돌아가는 것은 이번에 하지 않는다.

### 첫 화면(둘러보기)

```
┌──────────────────────────────────┐
│ ( 🔍 검색                  )  🔖 │  ← 둥근 검색창(surfaceSubtle), 오른쪽 북마크
├──────────────────────────────────┤
│ ┌────┐┌────┐┌────┐               │
│ │    ││    ││    │  3열, 세로 3:4│
│ │👁405만│    ││👁83만│  칸 사이 1pt │
│ └────┘└────┘└────┘               │
│ ...                              │
└──────────────────────────────────┘
```

- 칸은 3열, 가로:세로 3:4(시안의 칸 306×411px), 칸 사이 1pt. 좌우 여백 없이 화면 끝까지.
- 칸은 대표 미디어의 `previewUrl`을 꽉 채운다(`expo-image`). 영상 칸 왼쪽 아래에 조회수(눈 아이콘 + `405만`). 사진 칸에는 조회수를 붙이지 않는다(시안에서 사진 칸에는 없다).
- 조회수 표시: 한국어 `1만` 이상은 `405만`, `1,022만`(소수 한 자리까지: `33.8만`), 일본어는 `万`. 1만 미만은 쉼표(`8,312`). `Intl` 축약 표기는 Hermes에서 믿을 수 없어 `shared/lib/number-format.ts`에 직접 만든다.
- 검색창 아이콘은 `search`, 북마크는 Material Symbols `bookmark`(Outlined)를 `icon.tsx`에 추가한다.
- 빈 목록, 에러, 로딩은 `EmptyView`, `ErrorView`, `LoadingView`.

### 최근 검색

- 머리: 왼쪽 "최근 검색", 오른쪽 "모두 보기"(주황 글자 `colors.primary`. 시안은 파란색이지만 앱의 강조색을 쓴다).
- 처음 화면에는 최근 10개만 받는다. "모두 보기"는 탭 위에 쌓이는 새 화면(`app/search/recent.tsx`)에서 이어 받고, 머리 오른쪽에 "모두 지우기"가 있다(누르면 확인 창 → 모두 지우기).
- `USER` 줄: `Avatar`, 닉네임, 그 아래 회색 한 줄(`statusMsg` · 관계). 관계는 `FOLLOWING`이면 "팔로잉", `FRIEND`이면 "친구", `NONE`이면 생략. `statusMsg`가 없으면 관계만.
  - 누르면 최근 검색에 다시 남기고(맨 위로) `openProfile`.
- `KEYWORD` 줄: 동그라미 안에 시계 아이콘(Material Symbols `history`), 검색어.
  - 누르면 검색창에 그 검색어를 넣고 쇽 결과 격자를 연다(최근 검색에 다시 남긴다).
- 오른쪽 X: 그 줄을 바로 지운다(낙관적 업데이트, 실패하면 되돌리고 토스트).
- 최근 검색이 비어 있으면 "최근 검색 내역이 없어요".
- "모두 보기" 화면의 줄도 같다. `USER` 줄은 그 위에 프로필을 쌓는다. `KEYWORD` 줄은 `router.dismissTo({ pathname: '/search', params: { keyword } })`로 검색 탭에 돌아가고, 검색 화면이 그 params를 확인해 검색창에 넣고 쇽 결과 격자를 연다(프로필 설정의 고르기 시트와 같은 방식).
- 관계 표시를 맞추는 때: 검색 탭이 다시 보일 때(`useFocusEffect`) 최근 검색과 계정 결과를 다시 받는다. 다른 기능의 팔로우 동작은 고치지 않는다(검색 쿼리 키를 shared로 올리지 않는다).

### 계정 결과

- `users/search`를 입력이 300ms 멈추면 보낸다. `features/follows/use-debounced-value.ts`를 `shared/lib`로 올려 두 기능이 함께 쓴다.
- 줄 모양은 최근 검색의 `USER` 줄과 같다(X 없음).
- 줄을 누르면 키보드를 내리고, 최근 검색에 `USER`로 남기고, `openProfile`.
- 결과가 없으면 "검색 결과가 없어요".

### 쇽 결과 격자

- 키보드 검색 버튼을 누르면 앞뒤 공백을 지운 검색어로 `shok/search`를 부르고, 최근 검색에 `KEYWORD`로 남긴다.
- 공백과 `#`만 있는 검색어는 보내지 않는다(백엔드가 400을 준다).
- 칸은 둘러보기와 같은 컴포넌트.
- 결과가 없으면 "검색 결과가 없어요".

### 넘겨 보기(이어 보기)

- 경로 `app/shok/[postId].tsx`. 파라미터는 처음 볼 글 `postId`와 목록 출처 `keyword`(없으면 둘러보기). 탭 위에 쌓여 탭 바를 가린다. 오른쪽에서 밀려 들어온다.
  - 탭 경로 `/shok`(쇽 탭)과 다른 경로(`/shok/123`)다.
  - 화면 아무 데서나 옆으로 밀어 뒤로 가기는 남긴다(지도가 없다).
- 목록은 `shared/api`의 격자 훅을 같은 쿼리 키로 쓴다. 처음 위치는 목록에서 `postId`의 순서(`initialScrollIndex`). 캐시에 목록이 없으면(앱이 다시 켜진 경우 등) 첫 페이지를 받은 뒤 찾고, 없으면 그 글 하나만 보인다.
- 칸마다 `GET /api/v1/post/shok/{postId}`를 받아 `ShokItem`으로 그린다. 지금 글과 앞뒤 글만 받는다. 받는 동안은 `previewUrl`을 꽉 채워 보인다. 볼 수 없게 된 글(404 등)은 그 자리에 "볼 수 없는 쇽이에요"를 보인다.
- 재생 규칙, 좋아요·팔로우·댓글·작성자 누르기는 쇽 탭과 같다. 쇽 탭의 재생 판단(`useShokVisible`), 상태 표시줄 흰색 처리를 함께 쓴다.
- 왼쪽 위에 뒤로 가기 버튼(`chevronLeft`, 흰색, 그림자)을 겹친다.
- 끝에 가까워지면 다음 페이지를 받는다(격자에도 붙는다).
- 지금 글이 바뀔 때 조회수 올리기(`POST /post/{postId}/view`)를 한 번 부른다(같은 화면에서 같은 글은 한 번만). 단건 조회(`GET /post/shok/{postId}`)는 조회수를 올리지 않는다(명세에 조회수는 `/view`만 올린다고 되어 있다). 그래서 앞뒤 글을 미리 받아도 세지 않는다.
- 좋아요·팔로우를 바꾸면 그 글의 단건 캐시를 고친다. 팔로우는 같은 작성자의 다른 단건 캐시도 함께 고친다. 쇽 탭 목록 캐시도 지금처럼 함께 고친다. 홈 피드와 글 상세 캐시는 고치지 않는다(쇽 탭도 지금 고치지 않는다).
- 댓글 수: `adjustShokCommentCount`가 단건 캐시도 함께 고치게 넓힌다(댓글 시트 라우트가 이미 부른다).
- 넘겨 보기를 열 때 격자 목록을 다시 받지 않는다(다시 받으면 앞에 새 글이 끼어 위치가 밀린다). 격자 목록 쿼리의 `staleTime`을 길게 두고, 둘러보기는 당겨서 새로고침할 때만 다시 받는다.

### 폴더

```
src/shared/api/shok-tiles.ts        격자 목록 API(둘러보기, 쇽 검색), 타입 ShokTile, 쿼리 키, useShokTiles(source)
src/shared/lib/use-debounced-value.ts   follows에서 옮김
src/features/search/
  search-screen.tsx                 검색 탭 화면(상태 전환)
  recent-searches-screen.tsx        모두 보기
  components/                       search-bar, shok-tile-grid, shok-tile, recent-search-row, user-row
  api.ts                            사람 검색, 최근 검색 4개
  queries.ts                        사람 검색 무한 목록, 최근 검색 목록과 추가·삭제
  types.ts
src/features/shok/
  shok-viewer-screen.tsx            넘겨 보기
  api.ts                            getShokPost(postId) 추가
  queries.ts                        단건 쿼리 키, 좋아요·팔로우가 단건 캐시도 고치게
src/app/(tabs)/search.tsx           SearchScreen
src/app/search/recent.tsx           RecentSearchesScreen
src/app/shok/[postId].tsx           ShokViewerScreen
src/shared/i18n/locales/{ko,ja}/search.json
```

- 넘겨 보기를 여는 길은 `shared/lib/shok-routes.ts`의 `openShokViewer({ postId, keyword })`. 검색 기능이 쇽 기능을 import하지 않게 한다.

### 백엔드보다 먼저 만들기

- 둘러보기와 최근 검색 API는 아직 없다. 프론트는 위 계약대로 먼저 만들고 테스트는 가짜 응답으로 한다.
- 백엔드가 테스트 서버에 올리기 전에는 둘러보기 자리에 에러 화면이, 최근 검색 자리에 에러 화면이 보인다. 계정 결과, 쇽 결과 격자, 넘겨 보기(쇽 결과에서 열기)는 지금 API로 동작한다.
- PR은 테스트 서버에 백엔드가 올라와 시뮬레이터로 확인한 뒤 머지한다.

## Claude가 정한 것

- 경로 이름: `app/shok/[postId].tsx`, `app/search/recent.tsx`, `shared/api/shok-tiles.ts`
- 백엔드 요청 경로 이름(`/post/shok/explore`, `/search/recent`)과 최근 검색 최대 50개, 첫 화면 10개
- 최근 검색에 남기는 때: 계정을 누를 때, 키보드 검색 버튼을 누를 때, 최근 검색 줄을 누를 때
- 조회수는 영상 칸에만, `만`/`万` 축약 표기
- "모두 보기" 강조색은 시안의 파란색 대신 `colors.primary`
- 북마크는 "준비 중" 토스트
- 칸 사이 1pt, 3:4 비율
- 쇽 결과 격자에서 검색창을 다시 누르면 계정 결과(검색어 그대로)
- "모두 보기"에서 검색어 줄을 누르면 검색 탭으로 돌아가 결과 격자(`dismissTo` + params)
- 관계 표시는 검색 탭이 다시 보일 때 다시 받아 맞춘다
- 넘겨 보기의 좋아요·팔로우는 단건 캐시와 쇽 탭 목록만 고친다. 댓글 수는 단건 캐시까지 넓힌다
- 넘겨 보기는 지금 글이 바뀔 때 `/view`를 부른다
