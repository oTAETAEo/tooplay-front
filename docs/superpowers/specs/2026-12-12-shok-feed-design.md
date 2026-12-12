# 쇽 탭 설계

- 날짜: 2026-12-12
- 시안: `docs/design/shok-mockup.png` (900×2000, 360×800 프레임의 2.5배)
- 상태: 승인됨 (2026-12-12. 상단 필터 탭과 검색 버튼은 빼고 진행, 기록 줄은 백엔드 값이 올 때까지 숨김)
- 기기 확인 뒤 바꿈 (2026-12-12, 사용자 결정): 소리 버튼 제거, 쇽에서는 탭 바를 항상 어둡게, 오른쪽 버튼은 원 없이 옅은 그림자(인스타그램 릴스처럼), 제목 글자를 M으로 줄임

## 왜 만드나

탭 바의 세 번째(쇽)가 아직 "준비 중"이다. 출시된 앱을 교체하려면 쇽에서 글의 동영상과 사진을 화면 가득 보고, 위아래로 넘겨 다음 글을 볼 수 있어야 한다.

## 목표

```
┌────────────────────────────────────────┐
│                                        │
│     동영상(자동 재생, 반복) 또는 사진    │
│        화면(탭 바 위) 가득 채움          │   ♡ 253,000
│                                        │   💬 1,139
│                                        │   ↗
│ (사진) 제동은옵션                [팔로우] │   ⋮
│        2025.01.01 • 23:55              │
│        📍 경기도 성남시 분당구 삼평동     │
│ Today 2026-01-01                       │
│ 나의 주행은 오늘도 진화를… (두 줄)        │
└────────────────────────────────────────┘
 [홈] [검색] [쇽] [프로필] [나의 기록]        ← 지금 앱의 탭 바, 쇽에서는 어두운 바탕
```

1. 글 한 개가 탭 바 위 공간 전체를 차지하고, 위아래로 밀면 한 장씩 넘어간다. 끝에 가까워지면 다음 페이지를 붙인다.
2. 미디어: 동영상은 화면에 보이는 글에서만 소리를 켠 채 자동 재생하고 반복한다. 누르면 멈추고 다시 누르면 이어서 튼다. 사진은 그대로 보여 준다. 미디어가 여러 장이면 옆으로 넘겨 보고 위쪽에 점으로 위치를 보여 준다.
3. 소리 버튼은 두지 않는다(사용자 결정). 탭 바는 쇽에 있을 때 라이트, 다크 모드와 상관없이 어두운 바탕(`BottomTabBar`의 `appearance="media"`)이다.
4. 오른쪽 세로 버튼(원 없이 흰 아이콘과 옅은 그림자, 흰 미디어 위에서도 보이게): 좋아요(수), 댓글(수, 댓글 시트를 연다), 공유(`social.url`이 있을 때), 더 보기(⋮, 메뉴는 홈처럼 아직 없음).
5. 아래쪽: 작성자 사진, 닉네임, 날짜와 시간, 주소, 팔로우 버튼, 제목(한 줄, 글자 스타일 M), 본문(두 줄). 글자 아래에는 어두운 그라데이션을 깔아 밝은 영상 위에서도 읽히게 한다. 제목과 본문을 누르면 글 상세를 연다.
6. 팔로우 버튼: 누르면 바로 "팔로잉"으로 바뀌고(낙관적 업데이트), 다시 누르면 취소한다. 같은 작성자의 다른 글에도 함께 반영한다. 내 글에는 보이지 않는다.

## 하지 않는 것

- 상단 전체/자전거/러닝 필터, 검색 버튼(사용자 결정, 2026-12-12). 필터는 백엔드에 종목 값이 없다.
- 기록 줄은 홈 피드와 같은 `shared/ui`의 `WorkoutStats`(거리 · 획득고도 · 칼로리 · 기기)를 흰 글자로 본문 아래에 둔다(2026-12-12). 쇽 응답의 `stats`는 백엔드 team-tooplay/backend#556에서 홈과 같은 규칙으로 추가했다(기록이 없으면 객체는 오고 값만 null). 배포 전 서버에서는 기기 이름만 보인다.
- 더 보기 메뉴(신고 등), 조회 수 올리기(`POST /api/v1/post/{id}/view`), 쇽 검색
- 시안의 떠 있는 반투명 탭 바. 지금 앱의 탭 바(화면 아래에 붙음, ADR-0007)를 쓴다(사용자 결정)

## 실패로 보는 것

- 화면에 보이지 않는 글의 동영상 소리가 들림, 다른 탭으로 가도 동영상이 계속 재생됨
- 넘길 때 글이 한 장에 딱 맞게 멈추지 않음
- 동영상 여러 개를 동시에 만들어 메모리가 계속 늘어남

## 백엔드 계약 (team-tooplay/backend develop `da64dd2f`에서 확인)

- `GET /api/v1/post/shok?page=0&size=20` → `{ activitySimples: Item[], page, size, hasNext }`. v2는 없다. 페이지 번호 방식이다.
  - 서버가 최근 글, 팔로우한 사람 글, 무작위 글을 4:3:3으로 섞고 각각 `rand()`로 정렬한다. 페이지를 넘길 때 같은 글이 다시 올 수 있어 앱에서 id로 한 번만 보여 준다.
  - 공개 글, 쇽 노출을 켠 글, 준비된(READY) 미디어가 있는 글만 온다. 내 글은 오지 않는다.
- Item: 홈 피드 글에서 `stats`가 빠지고 `social.isFollowing`이 더해진 모양. `id`, `createdAt`(UTC), `author{userId, nickname, profile_image_url}`, `location{address}`, `dataSource{provider, deviceName}`, `activity{title, body, tags}`, `media[{id, url, thumbnailUrl, type: PHOTO|VIDEO}]`, `map{…}`, `social{likeCount, commentCount, isLiked, isFollowing, url}`. 객체마다 null일 수 있다.
- 좋아요: `POST/DELETE /api/v1/post/{id}/like` (본문 없음, 홈과 같음)
- 팔로우: `POST /api/v1/users/{targetUserId}/follow`, 취소: `DELETE /api/v1/users/{targetUserId}/unfollow`. 둘 다 `{ targetUserId }`를 준다.

## 방법

### 검토한 방법

| 방법                         | 장단점                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| **`expo-video` (고름)**      | Expo 공식 동영상 모듈. SDK 58과 맞는 버전이 있다. 네이티브 모듈이라 개발 빌드를 다시 해야 한다 |
| `react-native-video`         | 기능은 많지만 Expo 권장 모듈이 아니고 설정이 더 많다(AGENTS.md: Expo 모듈 우선)                |
| 동영상 없이 썸네일만(홈처럼) | 재빌드가 필요 없지만 쇽의 핵심(영상 재생)이 빠진다                                             |

목록은 React Native `FlatList`의 `pagingEnabled`로 세로 한 장씩 넘긴다(내 결정). 글 높이는 목록이 차지한 높이(`onLayout`)로 정한다. 탭 바와 안전 영역 계산을 따로 하지 않아도 되기 때문이다.

### 동영상 재생 (내 결정)

- 보이는 글(가운데 글)만 재생한다. `onViewableItemsChanged`로 지금 글의 번호를 정한다.
- 동영상 플레이어는 지금 글과 바로 앞뒤 글에만 만든다(`useVideoPlayer`, 화면에서 빠지면 저절로 해제). 그보다 먼 글은 썸네일만 그린다. 앞뒤 글은 미리 버퍼를 채워 넘기자마자 재생된다.
- 첫 장면이 그려지기 전까지 썸네일을 위에 덮어 검은 화면이 보이지 않게 한다(`onFirstFrameRender`).
- 쇽 탭을 벗어나면(`useIsFocused`) 모두 멈춘다.
- `nativeControls={false}`, `contentFit="cover"`. Android에서 `cover` 뷰가 겹치면 밖으로 삐져나오는 문제가 있어 `surfaceType="textureView"`를 쓴다.
- 쇽 화면이 보일 때는 상태 표시줄 글자를 흰색으로 한다. 루트 Stack의 `(tabs)` 화면 옵션 `statusBarStyle`을 바꾼다. (처음에는 iOS에서 `expo-status-bar`가 듣지 않는다고 적었으나, 2026-12-12 시뮬레이터에서 `<StatusBar style="light" />`도 iOS에서 바뀌는 것을 확인했다.)

### 기능 폴더

```
src/features/shok/
  shok-screen.tsx              세로 페이지 목록, 상태 화면
  components/shok-item.tsx     글 한 장(미디어 + 그라데이션 + 글자 + 오른쪽 버튼)
  components/shok-media.tsx    미디어 넘기기(여러 장이면 옆으로), 점
  components/shok-video.tsx    expo-video 플레이어 + 썸네일 덮개 + 멈춤 표시
  components/shok-actions.tsx  좋아요, 댓글, 공유, 더 보기
  components/shok-author.tsx   작성자, 날짜, 주소, 팔로우 버튼
  api.ts / queries.ts / types.ts
```

- `queries.ts`: `useShokFeed`(useInfiniteQuery), `useToggleShokLike`, `useToggleFollow`(둘 다 낙관적 업데이트, 실패하면 되돌리고 토스트), `adjustShokCommentCount`(댓글 시트 라우트가 이어 준다).
- 좋아요 API 함수는 홈과 같지만 기능끼리 import할 수 없어 쇽 `api.ts`에 따로 둔다.
- 내 사용자 id는 라우트 파일이 세션 스토어에서 읽어 props로 넘긴다(기능끼리 import 금지).
- 홈과 글 상세의 좋아요 캐시는 이어 주지 않는다. 서로 다른 목록이라 다시 열면 서버 값을 받는다.

### 토큰과 문구

- 색: 미디어 위 글자와 아이콘은 `textInverse`. 새 용도 색 `mediaBackground`(검정), `mediaScrim`(그라데이션 끝, 반투명 검정), `mediaControl`(팔로잉 버튼, 장 위치 점 배경), `mediaShadow`(아이콘 그림자), `mediaBorder`(어두운 탭 바 위 선)를 `tokens.ts`에 더한다.
- 문구: `shared/i18n/locales/{ko,ja}/shok.json` (팔로우, 팔로잉, 재생/멈춤, 빈 화면 등).
- 아이콘: Material Symbols에서 `playArrowFill`(멈춤 표시)을 `icon.tsx`에 더한다. 오른쪽 버튼은 홈과 같은 `favorite`, `sms`, `share`, `moreVert`.

### 시안 수치 (360×800 기준, 2.5배 이미지에서 잼)

- 작성자 사진 40(시안 50에서 줄임, 사용자 결정), 테두리 주황 1.5
- 오른쪽 버튼 오른쪽 여백 16(아이콘 크기 30, 간격 18은 인스타그램 레퍼런스를 보고 정함)
- 아래 글자 왼쪽 여백 12(시안 24에서 줄임, 사용자 결정)
- 팔로우 버튼 74×26, 흰 테두리 1, 둥근 모서리

## 결정 기록

동영상 라이브러리(`expo-video`)를 들이는 것은 되돌리기 어려운 결정이라 `docs/adr/0010-shok-video-expo-video.md`로 남긴다.

## 확인

- 테스트 먼저: `api.ts`(주소와 파라미터), `queries.ts`(다음 페이지, 좋아요와 팔로우 낙관적 업데이트와 되돌리기, 같은 작성자 글 모두 반영, 댓글 수), 쇽 화면(지금 글만 재생, 탭을 벗어나면 멈춤, 소리 버튼 없음, 내 글에 팔로우 버튼 없음).
- iOS 시뮬레이터에서 개발 빌드를 다시 만들고 시안과 비교한다.
