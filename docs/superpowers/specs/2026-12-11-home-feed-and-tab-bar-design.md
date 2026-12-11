# 홈 피드와 하단 탭 바 설계

- 날짜: 2026-12-11
- 시안: `docs/design/home-mockup.png`, `docs/design/tab-bar-mockup.png`
- 상태: 승인됨 (2026-12-11. 탭 이름, 인스타그램식 배치, 네 번째 버튼 제외, 홈 먼저 만들고 탭은 하나씩)

## 왜 만드나

로그인 뒤 도착하는 홈이 지금은 "홈" 글자만 있는 자리다. 출시된 앱을 교체하려면 첫 화면이 실제 피드를 보여 주고, 다른 기능으로 갈 하단 탭 바가 있어야 한다.

## 목표

1. 하단 탭 바: 시안처럼 화면 아래에 떠 있는 둥근 바, 아이콘 5개(글자 없음), 고른 탭은 주황색.
2. 홈 피드: 백엔드 `GET /api/v2/post/home`의 글을 보여 준다. 아래로 내리면 다음 페이지, 당겨서 새로고침.
3. 글 한 개의 배치는 인스타그램처럼 한다(사용자 결정). 시안의 테두리 상자와 운동 요약 상자는 쓰지 않는다. 시안에서는 아이콘, 색, 글자 스타일만 가져온다.

   ```
   TOOPLAY                        (내 사진) (종)
   ──────────────────────────────────────────
   (사진) 제동은옵션                          ⋮
          2025.01.01 • 23:55 · 📍 분당구 삼평동
   ┌────────────────────────────────────────┐
   │  사진 / 지도  (화면 가로 꽉, 정사각형)  │  ← 옆으로 넘김
   └────────────────────────────────────────┘
                    ● ○ ○                       ← 몇 번째 장인지
   ♡ 170   💬 15                           ↗ 공유
   Great Ride! 나의 주행은 오늘도 진화를…
   전체 주행 거리와 시간 대비 심박수의… 더보기
   ⚡ 227.9km · ⛰ 2,227m · 🔥 2,345Cal · ● Garmin Edge 840
   ──────────────────────────────────────────
   ```

   - 작성자 사진, 닉네임, 날짜와 시간(`2025.01.01 • 23:55` 모양), 주소(핀 아이콘), ⋮ 버튼
   - 사진들과 경로 지도(마지막 장)를 화면 가로 꽉 찬 정사각형으로 한 장씩 넘겨 보고, 아래 점으로 몇 번째 장인지 보여 준다
   - 좋아요(수), 댓글(수), 공유. 시안의 네 번째 버튼(기록으로 꾸미기)은 뺀다(사용자 결정)
   - 제목(한 줄), 본문(두 줄, 넘치면 "더보기"를 눌러 펼친다)
   - 운동 기록 한 줄: 거리 km, 획득고도 m, 칼로리 Cal, 기기 이름(초록 점)

4. 홈 위쪽: TOOPLAY 로고, 내 프로필 사진, 알림 종.

## 하지 않는 것

- 게시글 상세, 댓글 목록, 알림 목록
- 검색, 쇽, 프로필, 나의 기록 탭의 실제 화면. 홈을 끝낸 뒤 탭 하나씩 따로 설계하고 백엔드에 연결한다(사용자 결정)
- 기록으로 꾸미기(시안의 네 번째 버튼)
- 동영상 재생(썸네일만 보여 준다)
- 피드 안에서 지도를 움직이거나 확대하기
- 다크 모드 값(ADR-0005대로 토큰만 쓴다)

## 실패로 보는 것

- START/FINISH 표시가 지도의 경로 끝과 어긋남
- 사진과 지도를 넘길 때 세로 스크롤이 함께 움직이거나 막힘
- Mapbox 토큰이 없을 때 앱이 깨짐(토큰이 없으면 지도 장만 빠져야 한다)

## 백엔드 계약 (develop `b1c0d09e`에서 확인)

- `GET /api/v2/post/home?page=0&size=20` → `{ activitySimples: Item[], page, size, hasNext }`. 페이지 번호 방식이다(커서 아님).
- Item: `id`, `createdAt`(Instant, UTC), `author{userId, nickname, profile_image_url}`, `location{address}`, `dataSource{provider, deviceName}`, `activity{title, body, tags}`, `media[{id, url, thumbnailUrl, type: PHOTO|VIDEO}]`, `stats{distanceKm, elevGainM, caloriesCal}`, `map{encodedPolyline, start{lat,lng}, end{lat,lng}}`, `social{likeCount, commentCount, isLiked, url}`. 객체마다 null일 수 있다.
- 좋아요: `POST /api/v1/post/{id}/like`, 취소: `DELETE` 같은 경로. 둘 다 본문 없는 응답(껍데기 없음)이라 `shared/api/client`가 빈 본문을 받아도 되는지 확인하고, 안 되면 클라이언트에서 처리한다.
- 내 정보: `GET /api/v1/users/me` → `profileImage` 등.

## 방법

### 지도: Mapbox Static Images API (사용자가 고름)

검토한 방법

| 방법                              | 장점                                                                                                                                      | 단점                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **Mapbox 지도 이미지 (고름)**     | 기존 앱과 같은 지도. 네이티브 라이브러리와 재빌드가 없다. 옆으로 넘기기와 충돌하지 않는다. 이미지라 목록이 가볍고 `expo-image`가 캐시한다 | 피드에서 지도를 움직일 수 없다. 월 5만 건 넘으면 1,000건당 $1                           |
| Mapbox 지도 SDK(`@rnmapbox/maps`) | 움직이는 지도                                                                                                                             | 목록에 지도 뷰 여러 개는 무겁고, 넘기기 제스처와 부딪힌다. 네이티브 빌드 위험(Xcode 27) |
| 기기 기본 지도 / Google 지도      | Google 모바일 지도는 무료                                                                                                                 | 기존 앱과 모양이 달라진다. Google 키와 결제 계정 필요                                   |

이미지 주소 (내 결정: 중심과 확대 수준을 앱이 직접 계산한다)

```
https://api.mapbox.com/styles/v1/{style}/static/path-4+{주황}-1({인코딩된 경로})/{lon},{lat},{zoom}/{w}x{h}@2x?access_token=...
```

- 경로를 풀어(polyline 디코더, 정밀도 5) 경계 상자를 구하고, Web Mercator로 이미지 크기와 여백 안에 들어가는 중심과 확대 수준을 계산한다.
- 위치를 앱이 알기 때문에 START(초록 원)와 FINISH(주황 원) 표시와 글자 꼬리표를 이미지 위에 React Native 뷰로 정확히 겹친다. Mapbox 기본 핀으로는 시안의 꼬리표를 그릴 수 없어서다.
- 경로 문자열은 URL 인코딩한다. 주소가 8,192자를 넘으면 경로 점을 솎아 다시 인코딩한다.
- Mapbox 로고와 저작권 표시는 약관상 남긴다(기본값).
- 디코딩, 중심·확대 계산, 주소 만들기, 화면 좌표 변환은 순수 함수로 두고 테스트를 먼저 쓴다.

설정

- 토큰: `.env`의 `EXPO_PUBLIC_MAPBOX_TOKEN`(공개 토큰 `pk.`). `.env`는 이미 커밋에서 빠진다.
- 스타일: `EXPO_PUBLIC_MAPBOX_STYLE`, 값이 없으면 `mapbox/streets-v12`. 기존 앱 스타일 주소를 받으면 바꾼다.

### 탭 구조: Expo Router `Tabs` + 직접 그린 탭 바 (내 결정)

```
src/app/(tabs)/_layout.tsx   Tabs, tabBar에 FloatingTabBar
src/app/(tabs)/index.tsx      홈
src/app/(tabs)/search.tsx     준비 중
src/app/(tabs)/shok.tsx       준비 중
src/app/(tabs)/profile.tsx    준비 중
src/app/(tabs)/records.tsx    준비 중 (나의 기록)
```

- 루트 `_layout.tsx`의 `Stack.Protected guard={signedIn}` 안의 `index`를 `(tabs)`로 바꾼다. 홈 경로는 계속 `/`라 로그인 이동과 `navigation.test.tsx`는 그대로 성립한다.
- 탭 바는 `shared/ui/floating-tab-bar.tsx`. 기능을 모르는 공용 부품(아이콘, 접근성 이름, 선택 상태만 받는다).
- 탭 이름과 순서: 홈, 검색, 쇽, 프로필, 나의 기록(사용자 결정). 화면에는 글자를 안 쓰고 접근성 이름에 i18n 문구를 쓴다.
- 준비 중 탭은 `EmptyView`를 보여 준다.
- 목록 아래 여백은 탭 바 높이 + 아래 안전 영역만큼 둔다.

다른 방법: 기본 탭 바에 스타일만 입히기 → 떠 있는 둥근 모양과 그림자를 맞추기 어려워 뺐다. 네이티브 탭(`NativeTabs`) → iOS 기본 모양이라 시안과 다르다.

### 홈 기능 폴더

```
src/features/home/
  home-screen.tsx            헤더 + FlatList(글) + 상태 화면
  components/home-header.tsx
  components/post-item.tsx        글 한 개(머리, 미디어, 행동, 글, 운동 기록)
  components/media-carousel.tsx   가로 FlatList(pagingEnabled, 정사각형) + 장 표시 점
  components/route-map-image.tsx  지도 이미지 + START/FINISH 겹치기
  components/workout-stats.tsx    운동 기록 한 줄
  components/post-actions.tsx     좋아요, 댓글, 공유
  api.ts / queries.ts / types.ts
  map-image.ts               polyline 디코딩, 중심·확대, 주소, 좌표 변환 (순수 함수)
```

- 목록: `useInfiniteQuery`, 다음 페이지는 `hasNext ? page + 1 : undefined`.
- 좋아요: `useMutation`으로 바로 화면에 반영(낙관적 업데이트)하고, 실패하면 되돌리고 토스트.
- 내 프로필 사진: `useQuery`로 `/api/v1/users/me`. `home` 기능의 `api.ts`에 둔다(기능끼리 import 금지).
- 공유 버튼: React Native `Share`로 `social.url`을 보낸다(내 결정, 라이브러리 없음).
- 날짜: `shared/lib/date.ts`에 피드용 "날짜 • 시간" 함수를 추가한다(기기 시간대, ko/ja).
- 숫자: 거리 소수 한 자리, 나머지는 천 단위 쉼표(`Intl.NumberFormat`).
- 값이 없으면 숨긴다: 주소, 운동 기록 줄(stats와 기기 모두 없을 때), 지도 장(map 없음 또는 토큰 없음), 미디어 영역(사진도 지도도 없을 때), 장 표시 점(한 장뿐일 때).

### 아이콘

Material Symbols(Outlined)에서 SVG 경로를 받아 `shared/ui/icon.tsx`에 추가한다(앞서 받기로 허락받은 출처). 홈, 검색, 쇽(재생 원), 나의 기록(클립보드 막대), 알림, 더보기(⋮), 위치 핀, 경로, 산, 불꽃, 하트(빈·찬), 공유. 사람·말풍선은 이미 있다.

## 사용자에게 받을 것

1. Mapbox 공개 토큰 → `.env`에 직접 넣는다
2. 기존 앱의 지도 스타일(기본인지, `mapbox://styles/...` 주소인지)
   1, 2가 없어도 개발은 진행한다. 토큰이 없으면 지도 장만 빠진다.

## 결정 기록

지도 방식과 탭 구조는 되돌리기 어려운 결정이라 `docs/adr/0007-home-feed-tabs-and-static-map.md`로 남긴다.

## 확인

- 테스트 먼저: `map-image.ts`, 피드 쿼리(페이지 넘김), 좋아요 되돌리기, 글 컴포넌트(값이 없을 때 숨김), 탭 바(선택 표시, 이동).
- typecheck, lint, format:check, 전체 테스트.
- iOS 시뮬레이터 스크린샷을 `docs/design/home-mockup.png`와 비교한다.
