# 글 상세 화면 설계

- 날짜: 2026-12-12
- 시안: `docs/design/post-detail-mockup.png` (사용자가 준 이미지. 해상도가 낮아 수치는 360×800 기준으로 어림한다)
- 관련: [ADR-0004](../../adr/0004-frontend-libraries-and-conventions.md) 기능 폴더, [ADR-0007](../../adr/0007-home-feed-tabs-and-static-map.md) 피드 지도, [ADR-0008](../../adr/0008-comments-sheet-gorhom-bottom-sheet.md) 댓글 시트

## 왜 만드나

홈 피드의 글은 사진, 본문, 기록 한 줄만 보여 준다. 글을 누르면 그 운동을 자세히 보는 화면으로 간다. 경로를 지도에서 직접 확대해 보고, 기록 카드와 파워·심박수·속도·케이던스·고도 그래프를 보고, 그래프에 손가락을 대서 구간별 값을 확인한다.

## 목표, 하지 않는 것

- 목표
  - 피드 글의 사진·지도, 제목·본문, 기록 줄 중 어디를 한 번 눌러도 상세로 간다(사용자 결정). 좋아요·댓글·공유·더보기 버튼은 지금처럼 자기 일을 한다. 사진을 옆으로 넘기는 동작은 그대로다
  - 시안대로 그린다: 위에 움직이는 지도, 작성자, 제목, 본문, 좋아요·댓글·공유 상자, 기록 카드, 종목·기기, 채널별 그래프
  - 그래프를 길게 누르면 그 위치의 값이 보인다(사용자 결정, 시안에는 없음)
  - 실제 백엔드에 연결한다
- 하지 않는 것(사용자 결정): 공유 옆 네 번째 아이콘(시안의 네모 테두리 아이콘). 자리도 두지 않는다
- 하지 않는 것(내 판단): 더보기 메뉴의 내용(피드처럼 버튼만 둔다), 작성자 팔로우, 동영상 재생(피드처럼 썸네일만), 당겨서 새로고침
- 실패로 보는 것: 지도를 끌거나 그래프를 누를 때 화면 스크롤과 부딪혀 둘 다 제대로 안 되는 것. 상세에서 누른 좋아요나 쓴 댓글이 피드로 돌아갔을 때 맞지 않는 것

## 백엔드 계약 (team-tooplay/backend develop `da64dd2f`에서 확인)

- `GET /api/v1/post/{postId}/detail` → `{ activity }`. v2는 없다. 필드 이름이 snake_case와 camelCase가 섞여 있으니 그대로 받는다

```
activity = {
  id, title, content, location(문자열 "도시, 주, 나라" | null), created_at(UTC),
  type: "Cycling" | "Running" | null,
  author: { id, nickname, profile_image_url } | null,
  map: { encoded_polyline, start: {lat,lng}, end: {lat,lng} } | null,   // GPS를 숨긴 글은 null, 숨김 구간은 서버가 잘라서 준다
  images: [{ type: "PHOTO"|"VIDEO", url, thumbnail_url, order }],
  stats: [{ key, label(한국어), value(숫자), unit }],                  // 최대 6개, 서버가 정한 순서
  device: { name } , dataSource: { provider, deviceName },
  social: { likeCount, commentCount, isLiked, isFollowing, url },
  power, heart_rate, speed, cadence, pace: GraphChannel | null,
  elevation: { unit:"m", xAxisUnit, total_gain, max, graph } | null
}
GraphChannel = { unit, xAxisUnit: "sec" | "m" | null, avg, max, graph: [{ t, v | null }] }
```

- 그래프 `t`는 `xAxisUnit`에 따라 시작부터의 초 또는 미터다. 서버가 이미 구간 평균으로 점 수를 줄여서 준다
- 채널은 작성자가 숨겼거나 데이터가 없으면 null이다. 자전거 글은 `power`가 있고 `pace`가 없다. 러닝 글은 반대다
- 속도 그래프 값은 서버가 km/h로 바꿔 준다. 페이스는 분/km 소수(5.5 = 5분 30초)다
- 기록 카드 `key`: 자전거 `distance, elev_gain, moving_time(초), avg_speed, avg_power, calories, max_power, ftp, max_speed, avg_cadence, max_heart_rate`, 러닝 `distance, elev_gain, moving_time, avg_heart_rate, avg_pace, calories, max_pace, steps, avg_cadence, max_heart_rate` 중 값이 있는 앞의 6개
- 볼 수 없는 글(지워짐, 비공개 등): 404 `POST_001`
- 조회수: `POST /api/v1/post/{postId}/view` → 200, 본문 없음
- 좋아요: 피드와 같은 `POST/DELETE /api/v1/post/{postId}/like`
- 댓글: 이미 만든 댓글 시트(`post/[postId]/comments`)를 그대로 연다

## 방식

### 코드 위치 (내 추천, 사용자가 반대하지 않음)

- **A. 새 기능 폴더 `features/post-detail` (선택):** ADR-0004의 예시도 글 상세를 따로 둔다. 나중에 프로필, 검색에서 글을 열어도 같은 화면을 쓴다. 피드와 함께 쓰는 순수 함수(경로선 해독 `decodePolyline`, 지도 화면 맞춤 계산, 숫자 표시 `formatCount`, `formatDistanceKm`)는 `shared/lib`로 옮긴다. 좋아요 API 두 줄은 상세 기능에 따로 둔다
- B. `features/home` 안에 둔다: 옮길 코드가 없지만 홈 폴더가 커지고, 다른 탭에서 열 상세 화면이 홈 기능에 속한다

### 지도 (사용자 결정)

- **B. Mapbox 지도 SDK `@rnmapbox/maps` (선택):** 손가락으로 확대하고 옮긴다. 네이티브 라이브러리라 다시 빌드한다. ADR-0007이 "필요하면 게시글 상세에서 지도 SDK를 쓴다"고 남겨 둔 자리다
- A. 피드와 같은 정적 이미지: 새 라이브러리가 없지만 움직일 수 없다

### 지도 위 사진 버튼 (사용자 결정)

- **A. 지도 ↔ 사진 바꾸기 (선택):** 누르면 지도 자리가 사진 넘겨보기로 바뀌고, 다시 누르면 지도로 돌아온다
- B. 전체 화면 사진 보기: 화면이 하나 늘어난다

### 그래프 (사용자 결정)

- **`react-native-gifted-charts` (선택):** 사용자가 "손을 올리면 값이 보여야" 해서 라이브러리를 골랐다. `react-native-svg` 위에서 그리고, 색칠 영역 그라데이션, 평균 점선, 길게 눌러 값 보기(`pointerConfig`)가 들어 있다. 그라데이션에 `expo-linear-gradient`가 필요하다(Expo 모듈, 지도 때문에 어차피 다시 빌드)
- `react-native-svg`로 직접 그리기: 처음 추천이었다. 값 보기를 붙이려면 제스처 처리를 직접 짜야 한다
- `victory-native`: 가장 부드럽지만 최신판(44)이 요구하는 Skia(`react-native-skia` ≥2.15.5)와 Expo SDK 58이 고정한 `@shopify/react-native-skia` 2.14.0이 맞지 않는다

### 그래프 값 보기 (사용자 결정)

- **길게 눌러 보기 (선택):** 약 0.2초 누르고 있으면 세로선과 값 말풍선이 나오고, 그대로 옆으로 끌면 따라가고, 떼면 사라진다. 그냥 쓸어 올리면 스크롤된다
- 옆으로 끌면 바로: 비스듬한 스크롤과 부딪힌다

## 화면

```
┌──────────────────────────────┐
│(<)                           │  지도(정사각형, 화면 가로). 왼쪽 위 뒤로 가기 원형 버튼
│      ~~~ 경로선 ~~~          │  START / FINISH 표시는 피드와 같은 모양
│                         [사진]│  오른쪽 아래 주황 버튼: 사진 ↔ 지도. 사진이 없으면 숨김
├──────────────────────────────┤
│(사진) 닉네임              ⋮  │
│      2025.01.01 · 23:55      │
│      📍 위치                 │
│ 제목(굵게, 여러 줄)          │
│ 본문                         │
│┌────────────────────────────┐│
││ ♡ 170   💬 15          ⤴  ││  테두리 없는 한 줄. 아이콘은 피드와 같은 favorite / sms / share
│└────────────────────────────┘│
│┌───────────┐┌───────────┐    │
││거리       ││총 고도    │    │  기록 카드 2열, 최대 6장(3줄)
││42.5 km    ││334 m      │    │  값은 크게, 단위는 작게
│└───────────┘└───────────┘    │
│ [🚲 Cycle] [▢ Wahoo ELEMNT]  │  종목·기기 칩. 없는 것은 뺀다
│                              │
│ ⚡ 파워          ■ 파워(W) --Avg│  채널마다 한 덩어리
│┌────────────────────────────┐│
││ 600 ┤   /\                 ││  색칠 영역 + 평균 점선 + 축 숫자
││   0 ┼──────────────── 120  ││
│└────────────────────────────┘│
│ 최대 파워  596 W │ 평균 파워 104 W │
│ ♥ 심박수 ... ⏱ 속도 ... ⚙ 케이던스 ... ↗ 고도(총 상승 고도, 최대 고도)
└──────────────────────────────┘
```

- 화면 전체가 하나의 세로 스크롤이다. 지도 안에서 한 손가락으로 끌면 지도가 움직이고, 지도 밖에서 끌면 화면이 스크롤된다
- 상태 표시줄 영역까지 지도가 올라간다(시안처럼). 뒤로 가기 버튼은 안전 영역 아래에 두고 스크롤해도 그 자리에 떠 있는다. 지도가 위로 밀려 사라지면 상태 표시줄 뒤에 화면 배경색을 깔아 글자와 겹치지 않게 한다(내 판단)
- 맨 위 영역
  - 지도와 사진이 있으면: 지도를 먼저 보이고, 사진 버튼으로 바꾼다
  - 지도만 있으면: 사진 버튼 없음
  - 사진만 있으면(GPS 숨김, 토큰 없음): 사진 넘겨보기만, 버튼 없음
  - 둘 다 없으면: 맨 위 영역이 없고 뒤로 가기 버튼만 있는 머리 줄을 둔다
- 사진 넘겨보기는 피드와 같은 모양(정사각형, 옆으로 넘기기, 아래 점). 동영상은 썸네일
- 그래프 채널 순서: 파워 → 심박수 → 속도 → 페이스 → 케이던스 → 고도. null인 채널은 통째로 뺀다
- 그래프 한 덩어리: 머리(채널 아이콘, 이름, 오른쪽에 범례 "■ 이름 (단위)"와 "-- Avg"), 테두리 없는 그래프, 아래 두 칸(최대·평균). 덩어리 사이는 가는 선으로 나눈다. 고도는 평균 점선 없이 "총 상승 고도"(`total_gain`)와 "최대 고도"(`max`)
- 페이스 그래프는 위로 갈수록 빠르게(값이 작을수록 위) 그린다(내 판단, 러닝 앱의 관례). 아래 두 칸은 "최고 페이스"(`max` 자리에 서버가 가장 빠른 구간 페이스를 줌)와 "평균 페이스"
- 가로축: `xAxisUnit`이 `sec`이면 분(0, 20, 40 …), `m`이면 km. null이면 축 숫자 없이 그린다
- 값 말풍선: 그 점의 값과 단위, 가로축 위치(예: "152 bpm · 42분"). 페이스는 `5'30"` 꼴

## 동작

- 열기: 피드의 글을 누르면 `router.push('/post/[postId]')`. 상세 라우트는 로그인 가드 안에 둔다. 넘기는 것은 `postId`뿐이고, 상세는 API로 받는다(다른 탭에서 열어도 같게)
- 데이터: `usePostDetail(postId)` (TanStack Query, 키 `['postDetail', 'detail', postId]`). 화면을 열 때마다 다시 받는다(피드에서 누른 좋아요 같은 변화가 상세 캐시에 남아 있지 않게, 내 판단). 받는 동안 `LoadingView`, 실패하면 `ErrorView`(다시 시도). `POST_001`은 `errors.json`에 "볼 수 없는 글이에요" 류 문구를 넣고 다시 시도 버튼 대신 뒤로 가기를 보인다
- 조회수: 화면이 처음 열릴 때 한 번 `POST /view`를 보낸다. 실패해도 아무것도 보이지 않는다(내 판단)
- 좋아요: 상세 캐시에 바로 반영하고(낙관적), 실패하면 되돌리고 토스트. 피드 캐시의 같은 글도 함께 바꾼다. 상세 기능은 홈을 모르므로, 라우트 파일이 홈 쪽 함수(댓글 수의 `adjustCommentCount`처럼 `setFeedLiked` 같은 함수)를 이어 준다
- 댓글: 상자의 댓글 버튼은 피드와 같은 파라미터로 댓글 시트를 연다. 댓글을 쓰거나 지우면 댓글 시트 라우트 파일이 피드 캐시와 상세 캐시의 댓글 수를 함께 ±1 한다
- 공유: 피드와 같게 `Share.share({ message: social.url })`. url이 없으면 버튼을 숨긴다
- 작성 시각은 `formatDateTimeDot`, 숫자는 `formatCount`
- 기록 카드
  - 이름은 `key`로 문구 파일(`postDetail.stat.<key>`)에서 찾는다(일본어 때문에). 모르는 key가 오면 서버 `label`을 그대로 쓴다
  - `moving_time`은 초를 `1:12:30`으로, 페이스(`avg_pace`, `max_pace`)는 `5'30"`로, 나머지는 `formatCount`(거리는 소수 한 자리)
  - 단위는 서버 `unit` 그대로 쓰되 `s`(초)는 시간 꼴로 바꿨으니 보이지 않는다
- 종목 칩: `Cycling` → "Cycle", `Running` → "Run" 문구 키, 아이콘은 자전거/달리기. 기기 칩: `device.name`, 없으면 `dataSource.deviceName`
- 지도
  - 스타일은 피드와 같은 `EXPO_PUBLIC_MAPBOX_STYLE`(없으면 `mapbox/streets-v12`), 토큰은 `EXPO_PUBLIC_MAPBOX_TOKEN`. 토큰이 없으면 지도를 빼고 위 "사진만" 규칙을 따른다
  - 처음 카메라는 경로 전체가 여백을 두고 들어오게 맞춘다. 경로선 색은 피드 지도와 같게
  - Mapbox 로고와 저작권 표시는 끄지 않는다

## 색과 문구

- 그래프 채널 색(파랑·빨강·주황·청록·보라)은 `tokens.ts`의 `palette`에 시안 값으로 넣고 `colors`에 용도 이름(`chartPower`, `chartHeartRate` …)으로 둔다. 화면에는 색 값을 쓰지 않는다
- 새 문구 파일 `shared/i18n/locales/{ko,ja}/postDetail.json`, `resources.ts`에 둘 다 등록. 일본어는 한국어를 옮긴 초안으로 넣는다

## 기록으로 남길 결정

- ADR-0009를 새로 쓴다: 글 상세에서 `@rnmapbox/maps`(움직이는 지도)와 `react-native-gifted-charts`(+`expo-linear-gradient`)를 쓰는 이유, 버린 방법(정적 이미지, 직접 SVG, victory-native)
- `CLAUDE.md`의 지도 항목에 상세 지도를 한 줄 더한다

## 만드는 사람에게 맡기는 것

- 컴포넌트를 어떻게 나눌지, 파일 이름
- 그래프 점이 너무 많을 때 몇 개로 솎을지(부드럽게 보이고 길게 누르기가 느려지지 않는 선에서). `v`가 null인 점 처리
- 시안 간격, 글자 크기, 카드 모양의 정확한 수치(시안을 재서 상수와 주석으로)
- `@rnmapbox/maps` 버전과 설정. 비공개 다운로드 토큰이 필요한지는 먼저 설치하고 iOS 개발 빌드를 돌려 확인한다. 필요하면 사용자에게 알리고 기다린다(토큰은 사용자가 만들어 `.env`에 넣는다)
- 스크롤 안의 지도에서 Android 제스처가 부딪히면 그 해결 방법

## 확인

- 로직(API, 쿼리 훅, 숫자·시간·페이스 표시, 기록 카드 변환, 그래프 데이터 변환)은 테스트를 먼저 쓴다
- 화면 테스트에서 `@rnmapbox/maps`와 `react-native-gifted-charts`는 목으로 바꾼다
- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`
- iOS 시뮬레이터에서 자전거 글과 러닝 글을 열어 스크린샷을 찍고 시안과 비교한다. 지도 확대·이동, 사진 바꾸기, 그래프 길게 누르기, 좋아요 후 피드로 돌아가 숫자 확인

## 실기기 확인 뒤 바꾼 것 (2026-12-12)

- 디자인: 사용자 요청으로 소셜 줄, 기록 카드, 종목·기기 칩, 그래프 상자, 최대·평균 칸의 테두리를 모두 걷었다. 상자 대신 여백과 가는 선(hairline)으로 덩어리를 나눈다.
- 뒤로 가기 끌기: iOS 26부터 화면 아무 데서나 옆으로 끌면 뒤로 가서 지도·그래프를 끌 때 화면이 밀렸다. 글 상세 라우트는 `fullScreenGestureEnabled: false`로 화면 전체 끌기를 끄고, 왼쪽 가장자리 끌기만 남긴다.
- 지도: 백엔드 상세 API는 자세한 경로(`detailRoute`)가 없는 옛 글에 `map`을 null로 준다(피드는 `route`를 써서 지도가 있다). 라우트 파일이 피드 캐시의 같은 글 지도를 `fallbackMap`으로 넘긴다. 피드를 거치지 않고 열면 지도가 없다. 백엔드가 상세에서도 `route`로 대신 주면 이 우회는 필요 없다.
