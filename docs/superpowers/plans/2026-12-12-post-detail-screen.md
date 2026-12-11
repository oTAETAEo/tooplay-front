# 글 상세 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 홈 피드 글을 누르면 열리는 글 상세 화면(움직이는 지도·사진 바꾸기, 작성자와 본문, 좋아요·댓글·공유, 기록 카드, 종목·기기, 길게 눌러 값을 보는 채널 그래프)을 만들고 백엔드에 연결한다.

**Architecture:** 새 기능 폴더 `features/post-detail/`이 API, Query 훅, 표시 함수, 화면을 갖는다. 피드와 함께 쓰는 순수 함수(경로선 해독, Mapbox 설정, 숫자 표시)는 `shared/lib`로 옮긴다. 라우트 `app/post/[postId]/index.tsx`가 상세 화면을 그리고, 상세에서 바뀐 좋아요를 홈 피드 캐시에 이어 준다. 댓글 시트 라우트는 피드와 상세 캐시의 댓글 수를 함께 맞춘다(기능끼리 import 금지).

**Tech Stack:** Expo SDK 58, Expo Router, TanStack Query v5, `@rnmapbox/maps`, `react-native-gifted-charts` + `expo-linear-gradient`, i18next, React Native Testing Library v14, jest

**Spec:** `docs/superpowers/specs/2026-12-12-post-detail-screen-design.md`

## Global Constraints

- 브랜치 `feat/post-detail-screen`. 태스크마다 커밋하고, 끝나면 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` 통과
- 색 값 직접 금지(`useTheme()`의 `colors`), 문구 직접 금지(`t('postDetail.…')`, ko와 ja 둘 다), 폰트 굵기는 `fontFamily`
- 서버 데이터는 TanStack Query, 쿼리 키는 `post-detail/queries.ts` 안에서만: `['postDetail', 'detail', postId]`
- 기능끼리 import 금지. `shared/`는 `features/`를 import하지 않는다. 기능 사이 연결은 라우트 파일이 한다
- 패키지는 `npx expo install`로 넣는다. 네이티브 라이브러리를 넣었으니 `LANG=en_US.UTF-8 npx expo run:ios`로 다시 빌드한다
- Mapbox 토큰은 `EXPO_PUBLIC_MAPBOX_TOKEN`(공개 `pk.`), 스타일은 `EXPO_PUBLIC_MAPBOX_STYLE`(없으면 `mapbox/streets-v12`). Mapbox 로고와 저작권 표시는 끄지 않는다
- 상세 API는 v1뿐이다: `GET /api/v1/post/{postId}/detail`. 응답 필드 이름(snake_case와 camelCase 섞임)을 그대로 타입에 쓴다
- 그래프 값 보기: 길게 누르기 약 200ms 뒤 활성, 옆으로 끌면 따라가고 떼면 사라짐
- 아이콘은 `shared/ui/icon.tsx`에 Material Symbols Outlined 경로(viewBox `0 -960 960 960`)로 추가한다

## Review Focus

1. 맨 위 영역 조합(지도+사진, 지도만, 사진만, 둘 다 없음, Mapbox 토큰 없음): 사진 버튼과 뒤로 가기가 맞게 보인다 — Task 6 `PostHero` 테스트
2. 채널 그래프 점의 `v`가 null이거나 점이 1개: 앱이 죽지 않고 그 채널을 그린다(점 0개면 서버가 채널을 null로 준다) — Task 2 `toChartSeries` 테스트
3. `author`, `social`, `device`, `type`이 null인 글: 기본 사진, 숫자 0, 칩 생략으로 그린다 — Task 8 화면 테스트
4. 좋아요 실패: 상세 숫자가 되돌아가고 토스트, 피드 쪽에도 되돌림이 전달된다 — Task 3 `useToggleDetailLike` 테스트
5. 볼 수 없는 글(`POST_001`): "볼 수 없는 글" 문구와 뒤로 가기 버튼, 다시 시도 버튼은 없다 — Task 8 화면 테스트

---

### Task 1: 라이브러리 설치와 iOS 빌드 확인 (관문)

**Files:**

- Modify: `package.json`, `package-lock.json`, `app.json` (plugins에 `@rnmapbox/maps`)
- Create: `docs/adr/0009-post-detail-map-sdk-and-charts.md`
- Modify: `CLAUDE.md`(지도 항목에 한 줄)

- [ ] **Step 1:** `npx expo install @rnmapbox/maps react-native-gifted-charts expo-linear-gradient`
- [ ] **Step 2:** `app.json`의 `plugins`에 `["@rnmapbox/maps", { "RNMapboxMapsVersion": "<설치한 @rnmapbox/maps가 요구하는 Mapbox SDK 버전, plugin/install.md 기준>" }]`를 더한다
- [ ] **Step 3:** `LANG=en_US.UTF-8 npx expo run:ios`
      Expected: 빌드 성공, 앱이 시뮬레이터에서 열린다. **Mapbox SDK 다운로드가 인증 오류(401 등)로 막히면 여기서 멈추고 사용자에게 알린다**: Mapbox 계정에서 `DOWNLOADS:READ` 비공개 토큰을 만들어 달라고 하고, 받으면 `.env`의 공개 값이 아닌 빌드용 값(`RNMAPBOX_MAPS_DOWNLOAD_TOKEN` 환경 변수 등, 라이브러리 안내대로)으로 넣는다. `EXPO_PUBLIC_`로 시작하는 이름에 넣지 않는다
- [ ] **Step 4:** ADR-0009를 쓴다. 내용은 스펙의 "방식"(지도 SDK, gifted-charts, victory-native를 뺀 이유: Expo SDK 58의 `@shopify/react-native-skia` 2.14.0과 victory-native 44가 요구하는 `react-native-skia` ≥2.15.5 불일치)과 Step 3의 토큰 결과. ADR-0007의 "필요하면 게시글 상세에서 지도 SDK를 쓴다"를 이 ADR로 잇는다. `CLAUDE.md` 지도 항목에 "글 상세 지도는 `@rnmapbox/maps`(ADR-0009)" 한 줄
- [ ] **Step 5:** `npm run typecheck && npm test` 통과 확인 후 커밋 `글 상세에 쓸 지도 SDK와 그래프 라이브러리를 추가함`

### Task 2: 공용 함수 옮기기와 상세 표시 함수

**Files:**

- Create: `src/shared/lib/polyline.ts`(+`.test.ts`), `src/shared/lib/mapbox.ts`(+`.test.ts`), `src/shared/lib/number-format.ts`(+`.test.ts`)
- Modify: `src/features/home/map-image.ts`, `src/features/home/format.ts`(삭제하고 import를 바꾼다), home에서 이들을 쓰는 파일과 테스트(`types.ts`, `route-map-image.tsx`, `media-carousel.tsx`, `workout-stats.tsx`, `post-actions.tsx`, `post-item.test.tsx`의 `jest.mock('../map-image')`는 `jest.mock('@/shared/lib/mapbox')`로)
- Create: `src/features/post-detail/types.ts`, `src/features/post-detail/format.ts`, `src/features/post-detail/chart-data.ts`
- Test: `src/features/post-detail/format.test.ts`, `src/features/post-detail/chart-data.test.ts`

**Interfaces:**

- Produces (shared, 기존 구현을 그대로 옮기고 기존 테스트도 함께 옮긴다):
  - `shared/lib/polyline.ts`: `type LatLng = { lat: number; lng: number }`, `decodePolyline(encoded: string): LatLng[]`, `encodePolyline(points: LatLng[]): string`
  - `shared/lib/mapbox.ts`: `type MapboxConfig = { token: string; style: string }`, `getMapboxConfig(env?): MapboxConfig | null`
  - `shared/lib/number-format.ts`: `formatCount(n: number): string`, `formatDistanceKm(km: number): string`
- Produces (post-detail/types.ts, 스펙 "백엔드 계약" 그대로):
  - `GraphPoint = { t: number; v: number | null }`
  - `GraphChannel = { unit: string; xAxisUnit: 'sec' | 'm' | null; avg: number | null; max: number | null; graph: GraphPoint[] }`
  - `ElevationChannel = { unit: string; xAxisUnit: 'sec' | 'm' | null; total_gain: number | null; max: number | null; graph: GraphPoint[] }`
  - `StatItem = { key: string; label: string; value: number | null; unit: string | null }`
  - `DetailMedia = { type: 'PHOTO' | 'VIDEO'; url: string; thumbnail_url: string | null; order: number | null }`
  - `PostDetail = { id; map: { encoded_polyline: string | null; start: LatLng | null; end: LatLng | null } | null; images: DetailMedia[]; author: { id: number; nickname: string | null; profile_image_url: string | null } | null; location: string | null; created_at: string; title: string | null; content: string | null; stats: StatItem[]; type: 'Cycling' | 'Running' | null; device: { name: string | null } | null; dataSource: { provider: string | null; deviceName: string | null } | null; social: { likeCount: number; commentCount: number; isLiked: boolean; isFollowing: boolean; url: string | null } | null; power: GraphChannel | null; heart_rate: GraphChannel | null; speed: GraphChannel | null; cadence: GraphChannel | null; pace: GraphChannel | null; elevation: ElevationChannel | null }`
  - `PostDetailResponse = { activity: PostDetail | null }`
  - `type ChannelKey = 'power' | 'heartRate' | 'speed' | 'pace' | 'cadence' | 'elevation'`
- Produces (post-detail/format.ts):
  - `formatDuration(seconds: number): string`
  - `formatPace(minPerKm: number): string`
  - `formatStatValue(stat: StatItem): { value: string; unit: string | null }`
  - `formatAxisPosition(t: number, xAxisUnit: 'sec' | 'm' | null): string`
- Produces (post-detail/chart-data.ts):
  - `CHANNEL_ORDER: ChannelKey[]` = `['power', 'heartRate', 'speed', 'pace', 'cadence', 'elevation']`
  - `pickChannels(post: PostDetail): { key: ChannelKey; channel: GraphChannel | ElevationChannel }[]` — null 채널은 뺀다. `heartRate`는 `post.heart_rate`
  - `toChartSeries(channel, options: { invert: boolean }): { points: { value: number; t: number }[]; toDisplay: (value: number) => number; min: number; max: number }`

- [ ] **Step 1:** 옮길 세 파일의 테스트를 `src/shared/lib/`로 옮기고(home의 `format.test.ts`, `map-image.test.ts`에서 해당 부분), import를 새 경로로 바꾼다. 실행해 실패(모듈 없음) 확인
- [ ] **Step 2:** 함수를 옮기고 home 쪽 import와 목을 바꾼다. `npm test -- src/shared/lib src/features/home`가 통과하는지 확인
- [ ] **Step 3: 상세 표시 함수 테스트를 먼저 쓴다** (`format.test.ts`)

```ts
expect(formatDuration(4350)).toBe('1:12:30');
expect(formatDuration(1830)).toBe('30:30');
expect(formatPace(5.5)).toBe(`5'30"`);
expect(formatPace(4.999)).toBe(`5'00"`); // 초가 60으로 반올림되면 분을 올린다
expect(formatStatValue({ key: 'distance', label: '거리', value: 42.5, unit: 'km' })).toEqual({
  value: '42.5',
  unit: 'km',
});
expect(formatStatValue({ key: 'moving_time', label: '운동시간', value: 4350, unit: 's' })).toEqual({
  value: '1:12:30',
  unit: null,
});
expect(formatStatValue({ key: 'avg_pace', label: '평균 페이스', value: 5.5, unit: '/km' })).toEqual(
  { value: `5'30"`, unit: '/km' },
);
expect(formatStatValue({ key: 'calories', label: '칼로리', value: 1345, unit: 'Cal' })).toEqual({
  value: '1,345',
  unit: 'Cal',
});
expect(formatStatValue({ key: 'steps', label: '걸음 수', value: null, unit: 'steps' })).toEqual({
  value: '-',
  unit: 'steps',
});
expect(formatAxisPosition(2520, 'sec')).toBe('42'); // 분
expect(formatAxisPosition(12340, 'm')).toBe('12.3'); // km
expect(formatAxisPosition(60, null)).toBe('');
```

`formatAxisPosition`은 숫자 문자열만 돌려준다. 단위(분/km)는 화면에서 `t('postDetail.axisMinutes', { n })`, `t('postDetail.axisKm', { n })`로 붙인다.

- [ ] **Step 4: 그래프 데이터 테스트를 먼저 쓴다** (`chart-data.test.ts`)
  - `pickChannels`: 자전거 글(power, heart_rate, speed, cadence, elevation 있음, pace null) → 키 순서 `['power','heartRate','speed','cadence','elevation']`. 러닝 글(power null, pace 있음) → `['heartRate','speed','pace','cadence','elevation']`
  - `toChartSeries` 기본: `[{t:0,v:100},{t:60,v:null},{t:120,v:300}]` → `points`는 null 점을 바로 앞 값으로 채운 `[100,100,300]`(앞 값이 없으면 다음 값), `min 100`, `max 300`, `toDisplay(x) === x`
  - 점 1개: `[{t:0,v:5}]` → `points.length === 1`, 죽지 않는다
  - 모든 `v`가 null → `points`는 빈 배열
  - `invert: true`(페이스): `[{t:0,v:4},{t:60,v:6}]` → `points` 값 `[6,4]`(`min+max-v`), `toDisplay(6) === 4`
- [ ] **Step 5:** 실행해 실패 확인 → 구현 → 통과 확인
- [ ] **Step 6:** 커밋 `피드와 함께 쓰는 경로선, Mapbox 설정, 숫자 표시를 shared로 옮기고 상세 표시 함수를 추가함`

### Task 3: 상세 API와 Query 훅, 피드 좋아요 잇기

**Files:**

- Create: `src/features/post-detail/api.ts`, `src/features/post-detail/queries.ts`, `src/features/post-detail/test-utils/post-detail-fixture.ts`
- Modify: `src/features/home/queries.ts`(`setLiked`를 바깥에서 쓸 수 있는 `setFeedLiked`로)
- Test: `src/features/post-detail/api.test.ts`, `src/features/post-detail/queries.test.tsx`, `src/features/home/queries.test.tsx`

**Interfaces:**

- Consumes: Task 2의 `PostDetail`, `PostDetailResponse`
- Produces:
  - `getPostDetail(postId: number): Promise<PostDetailResponse>` → `api.get('/api/v1/post/{postId}/detail')`
  - `recordPostView(postId: number): Promise<void>` → `api.post('/api/v1/post/{postId}/view')`
  - `likePost(postId)`, `unlikePost(postId)` → `POST`/`DELETE /api/v1/post/{postId}/like`
  - `postDetailKeys = { all: ['postDetail'], detail: (postId: number) => ['postDetail', 'detail', postId] }`
  - `usePostDetail(postId: number)` → `useQuery`, `select: (res) => res.activity`, `staleTime: 0`(열 때마다 다시 받음), 404 `POST_001`은 재시도하지 않는다
  - `useRecordView(postId: number): void` — 화면이 처음 그려질 때 한 번 `recordPostView`, 실패는 무시
  - `useToggleDetailLike({ onError?: (error: unknown) => void; onLikedChange?: (postId: number, liked: boolean) => void })` → `mutate({ postId, liked })`. 상세 캐시를 낙관적으로 바꾸고 `onLikedChange(postId, liked)`를 부른다. 실패하면 되돌리고 `onLikedChange(postId, !liked)`와 `onError`
  - `adjustDetailCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1): void`
  - `makePostDetail(overrides?: Partial<PostDetail>): PostDetail` — 시안 값(제동은옵션, 2025-01-01T14:55:00Z, 경기도 성남시 분당구 삼평동, "Great Ride! …", 좋아요 170, 댓글 15, 기록 거리 42.5km·총 고도 334m·운동시간 4350s·평균 속도 21km/h(서버는 정수로 줌)·평균 파워 104W·칼로리 1345Cal, Cycling, Wahoo ELEMNT BOLT, power avg 104 max 596, heart_rate avg 156 max 199, speed avg 21 max 30(서버가 요약값을 반올림함), cadence avg 65 max 125, elevation total_gain 2334 max 75, 사진 1장, 지도 있음)
  - home: `setFeedLiked(queryClient: QueryClient, postId: number, liked: boolean): void`

- [ ] **Step 1: 테스트를 먼저 쓴다**
  - api: 세 경로와 메서드
  - `usePostDetail`: `activity`를 돌려준다. `ApiError(404, 'POST_001', …)`면 `getPostDetail`을 한 번만 부른다
  - `useRecordView`: 두 번 다시 그려도 한 번만 부른다. 실패해도 에러를 던지지 않는다
  - `useToggleDetailLike`: 누르면 바로 `isLiked true`, `likeCount 171`, `onLikedChange(1, true)`. 서버 실패면 `isLiked false`, `likeCount 170`, `onLikedChange(1, false)`, `onError` 한 번
  - `adjustDetailCommentCount(+1)` → 16, 캐시 없으면 아무 일 없음, 0 아래로 안 내려감
  - home `setFeedLiked(client, 1, true)` → 피드 캐시 글 1의 `isLiked true`, `likeCount 171`. 이미 같은 상태면 그대로
- [ ] **Step 2:** 실행해 실패 확인
- [ ] **Step 3:** 구현. `useToggleLike`는 `setFeedLiked`의 내부 함수를 그대로 쓰도록 정리한다
- [ ] **Step 4:** 통과 확인 후 커밋 `글 상세 API와 좋아요, 조회수, 댓글 수 훅을 추가함`

### Task 4: 토큰, 아이콘, 문구

**Files:**

- Modify: `src/shared/theme/tokens.ts`, `src/shared/ui/icon.tsx`, `src/shared/ui/error-view.tsx`(+`state-views.test.tsx`), `src/shared/i18n/resources.ts`, `src/shared/i18n/locales/{ko,ja}/errors.json`
- Create: `src/shared/i18n/locales/{ko,ja}/postDetail.json`

**Interfaces:**

- Produces:
  - `colors.chartPower`, `chartHeartRate`, `chartSpeed`, `chartPace`, `chartCadence`, `chartElevation` (각각 `palette`에 시안에서 잰 값: 파랑, 빨강, 주황, 페이스는 내 판단으로 초록 `palette.subG` 계열, 청록, 보라. palette 이름에 "시안 그래프 색" 주석)
  - 아이콘 이름: `photoLibrary`, `map`, `bolt`(파워), `speed`, `timer`(페이스), `autorenew`(케이던스), `trendingUp`(고도), `directionsBike`, `directionsRun`, `devices`. 심박수는 있는 `favoriteFill`, 뒤로 가기는 `chevronLeft`
  - `ErrorView`에 `actionLabel?: string` (없으면 지금처럼 `common.retry`)
  - 문구 키(ko 값, ja는 옮긴 초안):
    - `postDetail.back` 뒤로 가기, `showPhotos` 사진 보기, `showMap` 지도 보기, `routeMap` 경로 지도, `mapStart` START, `mapFinish` FINISH, `video` 동영상, `moreOptions` 더 보기 메뉴
    - `like` 좋아요, `unlike` 좋아요 취소, `comment` 댓글, `share` 공유하기
    - `stat.distance` 거리, `stat.elev_gain` 총 고도, `stat.moving_time` 운동시간, `stat.avg_speed` 평균 속도, `stat.max_speed` 최대 속도, `stat.avg_power` 평균 파워, `stat.max_power` 최대 파워, `stat.ftp` FTP, `stat.calories` 칼로리, `stat.avg_cadence` 평균 케이던스, `stat.avg_heart_rate` 평균 심박수, `stat.max_heart_rate` 최대 심박수, `stat.avg_pace` 평균 페이스, `stat.max_pace` 최고 페이스, `stat.steps` 걸음 수
    - `type.Cycling` Cycle, `type.Running` Run
    - `channel.power` 파워, `channel.heartRate` 심박수, `channel.speed` 속도, `channel.pace` 페이스, `channel.cadence` 케이던스, `channel.elevation` 고도
    - `max` 최대 {{name}}, `avg` 평균 {{name}}, `fastestPace` 최고 페이스, `totalGain` 총 상승 고도, `maxElevation` 최대 고도, `legendAvg` Avg
    - `axisMinutes` {{n}}분, `axisKm` {{n}}km
  - `errors.POST_001` 볼 수 없는 글이에요. 삭제되었거나 공개 범위가 바뀌었을 수 있어요.

- [ ] **Step 1:** `ErrorView`의 `actionLabel` 테스트를 먼저 쓰고 실패 확인 → 구현 → 통과
- [ ] **Step 2:** 토큰, 아이콘, 문구를 넣는다. `npm test -- src/shared`(resources 테스트가 ko·ja 키가 같은지 확인)와 `npm run typecheck` 통과
- [ ] **Step 3:** 커밋 `글 상세의 그래프 색, 아이콘, 문구를 추가함`

### Task 5: 그래프 한 덩어리 `ChannelChart`

**Files:**

- Create: `src/features/post-detail/components/channel-chart.tsx`
- Test: `src/features/post-detail/components/channel-chart.test.tsx`

**Interfaces:**

- Consumes: Task 2 `toChartSeries`, `formatAxisPosition`, `formatPace`, Task 4 색·아이콘·문구
- Produces: `ChannelChart({ channelKey: ChannelKey; channel: GraphChannel | ElevationChannel; width: number })`

- 머리: 채널 아이콘(색), 이름, 오른쪽 범례 "■ 이름 (단위)"와 고도 외에는 "-- Avg"
- 그래프: `react-native-gifted-charts`의 `LineChart` `areaChart`, 선 색과 아래로 옅어지는 채움은 채널 색, 고도 외에는 `avg`에 점선 기준선(`showReferenceLine1`, 페이스는 `invert` 후 위치), 가로 스크롤 없이 `width`에 맞춤, `pointerConfig`에 `activatePointersOnLongPress: true`, `activatePointersDelay: 200`, 말풍선은 "값 단위 · 가로축 위치"(페이스 값은 `formatPace`)
- 아래 두 칸: 일반 채널은 `max`(최대 {{name}}), `avg`(평균 {{name}}). 페이스는 최고 페이스 / 평균 페이스(`formatPace`). 고도는 총 상승 고도(`total_gain`) / 최대 고도(`max`). 값이 null이면 `-`
- 테스트에서 `react-native-gifted-charts`는 받은 props를 testID `line-chart`에 남기는 View로 목을 만든다

- [ ] **Step 1: 테스트를 먼저 쓴다**
  - 파워: 머리 "파워", 아래 "최대 파워 596 W", "평균 파워 104 W", `line-chart` props의 `pointerConfig.activatePointersOnLongPress === true`, 기준선 값 104
  - 페이스(avg 5.5, max 4.25): "최고 페이스 4'15\"", "평균 페이스 5'30\"", 데이터가 뒤집혀 들어감
  - 고도: "총 상승 고도 2,334 m", "최대 고도 75 m", 기준선 없음, "Avg" 범례 없음
  - avg가 null: "-"
- [ ] **Step 2:** 실패 확인 → 구현 → 통과
- [ ] **Step 3:** 커밋 `글 상세의 채널 그래프를 추가함`

### Task 6: 맨 위 영역 `PostHero`(지도 ↔ 사진)

**Files:**

- Create: `src/features/post-detail/components/post-hero.tsx`, `src/features/post-detail/components/route-map.tsx`, `src/features/post-detail/components/photo-pager.tsx`
- Test: `src/features/post-detail/components/post-hero.test.tsx`

**Interfaces:**

- Consumes: `decodePolyline`, `getMapboxConfig`(shared), `PostDetail['map']`, `DetailMedia[]`
- Produces: `PostHero({ map: PostDetail['map']; images: DetailMedia[]; size: number })` — 아무것도 없으면 `null`을 그린다(화면이 머리 줄을 대신 둔다). `hasHero(post: PostDetail, config: MapboxConfig | null): boolean`도 내보낸다

- `RouteMap`: `@rnmapbox/maps`의 `MapView`(스타일 `mapbox://styles/<config.style>`), `Camera`는 경로 점의 남서·북동 경계에 여백(피드 `MAP_PADDING` 48과 같게)을 두고 맞춤, `ShapeSource`+`LineLayer`로 경로선(`colors.accent`, 굵기 4), 출발·도착은 피드와 같은 원과 START/FINISH 꼬리표를 `MarkerView`로. 토큰은 `Mapbox.setAccessToken(config.token)`을 모듈이 처음 쓰일 때 한 번. 로고·저작권 표시는 그대로
- `PhotoPager`: 피드 `MediaCarousel`처럼 정사각형 가로 넘기기와 아래 점, 동영상은 썸네일과 재생 아이콘. `order` 오름차순
- 오른쪽 아래 버튼(시안의 주황 둥근 네모, `colors.accent` 바탕 `colors.onPrimary` 아이콘): 지도일 때 `photoLibrary`(`postDetail.showPhotos`), 사진일 때 `map`(`postDetail.showMap`). 지도와 사진이 둘 다 있을 때만 보인다
- 지도는 토큰과 `encoded_polyline`이 둘 다 있을 때만 있다고 본다
- 테스트에서 `@rnmapbox/maps`는 `MapView`, `Camera`, `ShapeSource`, `LineLayer`, `MarkerView`를 View로, `setAccessToken`을 `jest.fn()`으로 목. `getMapboxConfig`는 `@/shared/lib/mapbox` 목

- [ ] **Step 1: 테스트를 먼저 쓴다** (Review Focus 1)
  - 지도+사진: 지도가 보이고 "사진 보기" 버튼 → 누르면 사진 넘겨보기와 "지도 보기" 버튼 → 다시 누르면 지도
  - 지도만: 버튼 없음
  - 사진만(`map: null`): 사진, 버튼 없음
  - 토큰 없음 + 사진: 사진, 버튼 없음
  - 둘 다 없음: `hasHero`가 false, 아무것도 그리지 않음
- [ ] **Step 2:** 실패 확인 → 구현 → 통과
- [ ] **Step 3:** 커밋 `글 상세의 움직이는 지도와 사진 바꾸기를 추가함`

### Task 7: 작성자, 본문, 소셜 상자, 기록 카드, 칩

**Files:**

- Create: `src/features/post-detail/components/detail-header.tsx`, `social-box.tsx`, `stat-grid.tsx`, `activity-chips.tsx`
- Test: `src/features/post-detail/components/detail-sections.test.tsx`

**Interfaces:**

- Produces:
  - `DetailHeader({ post: PostDetail })` — 피드 `PostHeader`와 같은 모양(사진 36, 닉네임, `formatDateTimeDot(created_at)`, 위치 아이콘+`location`, 동작 없는 더보기)
  - `SocialBox({ post: PostDetail; onToggleLike: (liked: boolean) => void; onOpenComments: () => void })` — 테두리 상자(`colors.border`, `radius.md`) 안에 `favorite`/`favoriteFill`(눌렀을 때 `colors.accent`), `sms`, 오른쪽 `share`(url 있을 때만, `Share.share({ message: url })`). 아이콘 크기(26)는 피드 `PostActions`와 같고, 접근성 문구는 `postDetail.like`, `unlike`, `comment`, `share`
  - `StatGrid({ stats: StatItem[] })` — 2열 카드(`colors.surface`, 테두리, `radius.md`), 이름은 `t('postDetail.stat.<key>', { defaultValue: stat.label })`, 값은 `formatStatValue`(값 크게 `typography.l`, 단위 작게 `typography.xs`)
  - `ActivityChips({ type: PostDetail['type']; deviceName: string | null })` — 종목 칩(자전거/달리기 아이콘 `colors.accent`, `postDetail.type.*`), 기기 칩(`devices` 아이콘). 둘 다 없으면 `null`

- [ ] **Step 1: 테스트를 먼저 쓴다**
  - 헤더: "제동은옵션", `formatDateTimeDot('2025-01-01T14:55:00Z')`, "경기도 성남시 분당구 삼평동". `author: null`이면 닉네임 빈 칸과 기본 사진
  - 소셜: "170", "15", 좋아요 누르면 `onToggleLike(true)`, 댓글 누르면 `onOpenComments`, `url: null`이면 공유 없음, `social: null`이면 "0"
  - 기록: "총 고도" "334" "m", "운동시간" "1:12:30", 모르는 key `{ key: 'foo', label: '서버 이름', … }`는 "서버 이름"
  - 칩: "Cycle", "Wahoo ELEMNT BOLT". `type: null`, 기기 없음이면 아무것도 없음
- [ ] **Step 2:** 실패 확인 → 구현 → 통과
- [ ] **Step 3:** 커밋 `글 상세의 작성자, 소셜 상자, 기록 카드, 종목·기기 칩을 추가함`

### Task 8: 상세 화면과 라우트, 피드에서 열기

**Files:**

- Create: `src/features/post-detail/post-detail-screen.tsx`(+`.test.tsx`), `src/app/post/[postId]/index.tsx`
- Modify: `src/app/_layout.tsx`(가드 안에 `<Stack.Screen name="post/[postId]/index" />`), `src/app/post/[postId]/comments.tsx`(댓글 수를 피드와 상세 둘 다), `src/features/home/components/post-item.tsx`, `media-carousel.tsx`, `post-text.tsx`, `workout-stats.tsx`, `src/features/home/home-screen.tsx`, 관련 home 테스트

**Interfaces:**

- Consumes: Task 3 훅, Task 5~7 컴포넌트, home `setFeedLiked`, `adjustCommentCount`, post-detail `adjustDetailCommentCount`
- Produces:
  - `PostDetailScreen({ postId: number; onLikedChange?: (postId: number, liked: boolean) => void; onBack: () => void })`
  - home `PostItem`에 `onOpen: (postId: number) => void`. 사진·지도 슬라이드, 본문(`PostText`), 기록 줄(`WorkoutStats`)을 누르면 부른다. `HomeScreen`은 `router.push({ pathname: '/post/[postId]', params: { postId: String(id) } })`

- 화면: `ScrollView` 하나. 위에서부터 `PostHero`(화면 가로 정사각형, 상태 표시줄 아래까지 올라감) 또는 `hasHero`가 false면 뒤로 가기 머리 줄 → `DetailHeader` → 제목(`typography.l`, 여러 줄)·본문(`typography.s`) → `SocialBox` → `StatGrid` → `ActivityChips`(기기 이름은 `device.name ?? dataSource.deviceName`) → `pickChannels` 순서대로 `ChannelChart`
- 뒤로 가기 원형 버튼(`chevronLeft`, `postDetail.back`)은 `position: 'absolute'`로 안전 영역 아래 왼쪽에 고정. 스크롤이 맨 위 영역 높이를 지나면 상태 표시줄 높이(`insets.top`)의 배경 띠를 `colors.surface`로 보인다
- `usePostDetail`, `useRecordView`, `useToggleDetailLike({ onError: toast, onLikedChange })`. 로딩 `LoadingView`, 에러는 `ErrorView` — `ApiError` code `POST_001`이거나 받은 `activity`가 null이면(문구는 `errors.POST_001`) `actionLabel={t('postDetail.back')}`, `onRetry={onBack}`, 아니면 다시 시도
- 댓글 버튼: 피드와 같은 `router.push({ pathname: '/post/[postId]/comments', params: { postId, authorId, authorName } })`
- 라우트: `toId` 검사(댓글 라우트와 같게), `onLikedChange={(id, liked) => setFeedLiked(queryClient, id, liked)}`, `onBack={() => router.back()}`
- 댓글 라우트: `onCommentCountChange={(delta) => { adjustCommentCount(queryClient, id, delta); adjustDetailCommentCount(queryClient, id, delta); }}`

- [ ] **Step 1: 화면 테스트를 먼저 쓴다** (`@rnmapbox/maps`, `react-native-gifted-charts`, `./api` 목)
  - 시안 글: "Great Ride!…", "170", 기록 6장, "Cycle", 그래프 머리 순서 파워→심박수→속도→케이던스→고도
  - 러닝 글: 파워 없음, 페이스 있음
  - 좋아요 누르면 "171"과 `onLikedChange(1, true)`. 실패하면 "170", 토스트, `onLikedChange(1, false)` (Review Focus 4)
  - `author`, `social`, `device`, `type`이 모두 null인 글이 죽지 않고 그려진다 (Review Focus 3)
  - `POST_001`: 문구 "볼 수 없는 글이에요…", "뒤로 가기" 누르면 `onBack`, "다시 시도"는 없다 (Review Focus 5)
  - 열면 `recordPostView(1)` 한 번
- [ ] **Step 2: 피드 테스트를 먼저 고친다** — `post-item.test.tsx`: 본문, 기록 줄, 사진 슬라이드를 누르면 `onOpen(1)`. 좋아요·댓글 버튼은 `onOpen`을 부르지 않는다
- [ ] **Step 3:** 실패 확인 → 구현(화면, 라우트, `_layout.tsx`, 댓글 라우트, 피드) → `npm test` 전체 통과
- [ ] **Step 4:** 커밋 `피드 글을 누르면 글 상세 화면을 열게 함`

### Task 9: 시뮬레이터 확인과 마무리

- [ ] **Step 1:** `npm run typecheck && npm run lint && npm run format:check && npm test` 모두 통과
- [ ] **Step 2:** 개발 빌드에서 자전거 글과 러닝 글을 열어 스크린샷을 찍고 `docs/design/post-detail-mockup.png`와 비교한다. 간격과 글자 크기가 다르면 상수를 고치고 시안 기준 주석을 단다
- [ ] **Step 3:** 손으로 확인: 지도 확대·이동, 지도 밖 스크롤, 사진 버튼 바꾸기, 그래프 길게 눌러 끌기(그냥 쓸면 스크롤), 상세에서 좋아요 후 뒤로 가서 피드 숫자, 상세에서 댓글 쓰고 숫자, 뒤로 가기 버튼과 상태 표시줄 띠
- [ ] **Step 4:** 고친 것이 있으면 커밋 `글 상세 화면을 시안에 맞춰 다듬음`
