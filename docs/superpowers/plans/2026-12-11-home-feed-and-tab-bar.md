# 홈 피드와 하단 탭 바 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 로그인 뒤 홈에 백엔드 피드를 인스타그램식으로 보여 주고, 화면 아래에 떠 있는 탭 바 5개(홈, 검색, 쇽, 프로필, 나의 기록)를 둔다.

**Architecture:** 루트 Stack의 로그인 가드 안 `index`를 `(tabs)` 그룹으로 바꾸고, Expo Router `Tabs`에 직접 그린 `FloatingTabBar`를 단다. 홈은 `features/home`에서 TanStack Query(`useInfiniteQuery`, 페이지 번호)로 `/api/v2/post/home`을 부른다. 경로 지도는 Mapbox Static Images 이미지이고, 중심과 확대 수준을 앱이 계산해 START/FINISH 표시를 이미지 위에 겹친다.

**Tech Stack:** Expo SDK 58, Expo Router(Tabs), TanStack Query v5, expo-image, react-native-svg(Icon), i18next, Jest + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-12-11-home-feed-and-tab-bar-design.md`

## Global Constraints

- CLAUDE.md 규칙 그대로: `app → features → shared`, 기능끼리 import 금지, 화면에서 `fetch` 금지, 색은 `useTheme()`의 `colors`만, 문구는 `t()`(ko, ja 둘 다), 아이콘은 `shared/ui`의 `Icon`(Material Symbols Outlined SVG 경로), 이미지는 `expo-image`, 에러 문구는 `getErrorMessage`.
- 커밋하지 않는다. 사용자가 요청할 때만 커밋한다(각 Task 끝의 커밋 단계 없음).
- 새 패키지를 추가하지 않는다. 필요하면 멈추고 사용자에게 묻는다.
- Mapbox 토큰: `process.env.EXPO_PUBLIC_MAPBOX_TOKEN`(공개 토큰 `pk.`), 스타일: `process.env.EXPO_PUBLIC_MAPBOX_STYLE`, 없으면 `mapbox/streets-v12`. 토큰이 없으면 지도 장만 빠진다.
- Mapbox 로고와 저작권 표시는 끄지 않는다(`logo`, `attribution` 기본값).
- 강조색(탭 선택, 경로선, 좋아요 찬 하트, 운동 기록 아이콘)은 `colors.accent`(#FF5917), START 원은 `colors.success`.
- 테스트 명령: `perl -e 'alarm 500; exec @ARGV' npx jest <경로>`(Node 24: `export NVM_DIR="$HOME/.nvm" && . "$NVM_DIR/nvm.sh" >/dev/null 2>&1 && nvm use 24 >/dev/null`).
- 끝내기 전에 `npm run -s typecheck`, `npm run -s lint`, `npm run -s format:check`, 전체 jest 통과.

## Review Focus

1. 사진 없이 지도만 있는 글, 사진도 지도도 없는 글 → 미디어 영역이 지도 한 장만, 또는 아예 없이 그려진다(Task 6 테스트).
2. 점이 하나뿐이거나 시작과 끝이 같은 경로 → 확대 수준이 `MAX_ZOOM`에서 멈추고 NaN이 나오지 않는다(Task 2 테스트).
3. 좋아요를 빠르게 두 번 누름, 서버 실패 → 마지막 상태가 서버와 맞고, 실패하면 이전 수와 하트로 되돌아간다(Task 5 테스트).
4. 경로가 길어 이미지 주소가 8,192자를 넘음 → 점을 솎아 8,192자 이하로 만든다(Task 2 테스트).
5. `author`, `activity`, `social`, `stats`가 null인 글 → 앱이 깨지지 않고 해당 부분만 숨거나 0으로 보인다(Task 6 테스트).

---

### Task 1: 본문 없는 성공 응답 받기

좋아요 API(`POST`/`DELETE /api/v1/post/{id}/like`)는 껍데기 없이 빈 본문으로 성공한다. 지금 클라이언트는 이를 `ApiError(UNKNOWN)`로 던진다.

**Files:**

- Modify: `src/shared/api/client.ts` (`send` 안, `parseJson` 다음)
- Test: `src/shared/api/client.test.ts`

**Interfaces:**

- Produces: 2xx이고 본문이 비면 `request`가 `undefined`를 돌려준다.

- [ ] **Step 1: 실패하는 테스트** — `test('성공 응답의 본문이 비어 있으면 undefined를 돌려준다')`: 가짜 fetch가 `status 200`, 본문 `''`를 주면 `await client.post('/api/v1/post/1/like')`가 `undefined`. 같은 describe에 `test('실패 응답의 본문이 비어 있으면 UNKNOWN 에러다')`: `status 500`, 본문 `''` → `ApiError`, `code === CLIENT_ERROR_CODES.unknown`(지금 동작 고정).
- [ ] **Step 2: 실행해서 첫 테스트가 실패하는지 확인**
- [ ] **Step 3: 구현** — `if (response.ok && json === undefined) return undefined;`를 envelope 검사 앞에 둔다.
- [ ] **Step 4: 통과 확인** — `src/shared/api/client.test.ts` 전체 PASS.

### Task 2: Mapbox 지도 이미지 계산 (순수 함수)

**Files:**

- Create: `src/features/home/map-image.ts`
- Test: `src/features/home/map-image.test.ts`

**Interfaces:**

- Produces:

  ```ts
  export type LatLng = { lat: number; lng: number };
  export type MapViewport = { center: LatLng; zoom: number }; // center 소수 6자리, zoom 소수 2자리로 반올림된 값
  export type MapboxConfig = { token: string; style: string };
  export const MAX_ZOOM = 16;
  export const MAX_URL_LENGTH = 8192;
  export function decodePolyline(encoded: string): LatLng[]; // 정밀도 5
  export function encodePolyline(points: LatLng[]): string;
  export function fitViewport(
    points: LatLng[],
    size: { width: number; height: number },
    padding: number,
  ): MapViewport;
  export function projectToImage(
    point: LatLng,
    viewport: MapViewport,
    size: { width: number; height: number },
  ): { x: number; y: number };
  export function buildStaticMapUrl(args: {
    config: MapboxConfig;
    encodedPolyline: string;
    viewport: MapViewport;
    size: { width: number; height: number };
    strokeColor: string;
  }): string;
  export function getMapboxConfig(env?: Record<string, string | undefined>): MapboxConfig | null; // 기본값 process.env
  ```

  `size`는 dp(논리 픽셀). 주소에는 `{width}x{height}@2x`로 넣는다. `strokeColor`는 `#FF5917` 형태로 받아 `#`를 뗀다.

- [ ] **Step 1: 실패하는 테스트**
  - `decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')`→`[{lat:38.5,lng:-120.2},{lat:40.7,lng:-120.95},{lat:43.252,lng:-126.453}]`(Google 문서 예제). `encodePolyline(그 결과)`는 원래 문자열.
  - `fitViewport`: 두 점 `(37.5,127.0)`, `(37.6,127.1)`, 크기 `360x360`, 여백 `40` → center가 두 점의 Mercator 중간(위도는 37.55보다 약간 큼, `toBeCloseTo(37.5501, 3)`), 그리고 두 점을 `projectToImage`로 옮기면 x, y가 모두 `[40, 320]` 안이고, 적어도 한 축은 경계(40 또는 320)에 `toBeCloseTo(…, 0)`.
  - 점 하나 또는 같은 두 점 → `zoom === MAX_ZOOM`, center는 그 점, 값에 NaN 없음.
  - `projectToImage(center, viewport, size)` → `{x: width/2, y: height/2}`.
  - `buildStaticMapUrl` 결과가 `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/path-4+FF5917-1(` 로 시작하고, 경로는 `encodeURIComponent`된 값, `/{lng},{lat},{zoom}/360x360@2x?access_token=pk.test`로 끝난다.
  - 점 3,000개짜리 경로로 만든 주소의 길이 `<= MAX_URL_LENGTH`, 첫 점과 마지막 점은 남아 있다(디코딩해서 확인).
  - `getMapboxConfig({})` → `null`; `getMapboxConfig({EXPO_PUBLIC_MAPBOX_TOKEN:'pk.x'})` → `{token:'pk.x', style:'mapbox/streets-v12'}`; 스타일이 `mapbox://styles/user/abc`로 오면 `'user/abc'`로 바꾼다.
- [ ] **Step 2: 실행해서 실패 확인**
- [ ] **Step 3: 구현** — Mapbox 정적 이미지는 512px 타일 기준이다.
  ```
  worldX(lng, z) = (lng + 180) / 360 * 512 * 2^z
  worldY(lat, z) = (1 - ln(tan(φ) + 1/cos(φ)) / π) / 2 * 512 * 2^z   (φ = lat 라디안, ±85.0511로 자름)
  fitViewport: z0에서 경계 상자의 dx, dy를 구해
    zoom = min(MAX_ZOOM, log2(min((w - 2p) / dx, (h - 2p) / dy)))   (dx 또는 dy가 0이면 그 축은 무시, 둘 다 0이면 MAX_ZOOM)
    center = 경계 상자 Mercator 중점을 위경도로 되돌림
    반올림한 값을 돌려준다. projectToImage는 반올림된 viewport로 계산한다(그래야 이미지와 겹친다).
  projectToImage: x = worldX(p) - worldX(center) + w/2, y도 같은 방식.
  buildStaticMapUrl: 주소가 MAX_URL_LENGTH를 넘으면 decode → 첫·끝 점을 남기고 n번째 점만 남겨 encode → 다시 만든다(n = 2, 3, … 넘지 않을 때까지).
  ```
- [ ] **Step 4: 통과 확인**

### Task 3: 피드용 날짜와 숫자 표시

**Files:**

- Modify: `src/shared/lib/date.ts`
- Test: `src/shared/lib/date.test.ts`
- Create: `src/features/home/format.ts`, Test: `src/features/home/format.test.ts`

**Interfaces:**

- Produces:
  - `formatDateTimeDot(value: string, options?: FormatOptions): string` → `'2025.01.01 • 23:55'`(ko, ja 같은 모양, 24시간, 두 자리 채움, 기기 시간대). `Intl.DateTimeFormat(...).formatToParts`로 년·월·일·시·분을 꺼내 조립한다(`hourCycle: 'h23'`).
  - `formatDistanceKm(km: number): string` → 소수 한 자리(`227.94 → '227.9'`, `1234.5 → '1,234.5'`).
  - `formatCount(n: number): string` → 천 단위 쉼표(`2227 → '2,227'`).

- [ ] **Step 1: 실패하는 테스트** — `formatDateTimeDot('2025-01-01T14:55:00Z', {timeZone:'Asia/Seoul'})` → `'2025.01.01 • 23:55'`; `{language:'ja', timeZone:'Asia/Tokyo'}`도 같은 값; 자정 `'2025-01-01T15:00:00Z'`(서울) → `'2025.01.02 • 00:00'`. 숫자 두 함수는 위 예시 그대로, `formatCount(0) → '0'`.
- [ ] **Step 2: 실패 확인** · **Step 3: 구현** · **Step 4: 통과 확인**

### Task 4: 하단 탭 바와 탭 라우트

**Files:**

- Create: `src/shared/ui/floating-tab-bar.tsx`, Test: `src/shared/ui/floating-tab-bar.test.tsx`
- Modify: `src/shared/ui/icon.tsx`(아이콘 추가), `src/shared/ui/index.ts`(export)
- Create: `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/search.tsx`, `src/app/(tabs)/shok.tsx`, `src/app/(tabs)/profile.tsx`, `src/app/(tabs)/records.tsx`
- Move: `src/app/index.tsx` → `src/app/(tabs)/index.tsx`
- Modify: `src/app/_layout.tsx`(가드 안 `<Stack.Screen name="index" />` → `name="(tabs)"`)
- Modify: `src/shared/i18n/locales/{ko,ja}/common.json`(`tabs` 키), `src/navigation.test.tsx`

**Interfaces:**

- Consumes: `Icon`, `useTheme`.
- Produces:
  ```ts
  export type FloatingTabItem = { key: string; icon: IconName; label: string }; // label은 접근성 이름
  export const FLOATING_TAB_BAR_HEIGHT = 64; // 시안 tab-bar-mockup 높이 156px ÷ 3배 ≈ 52 + 위아래 여백. 시뮬레이터에서 맞춘다
  export function FloatingTabBar(props: {
    items: FloatingTabItem[];
    activeKey: string;
    onPress: (key: string) => void;
  }): JSX.Element;
  export function useFloatingTabBarInset(): number; // 탭 바 높이 + 아래 안전 영역 + 바 아래 여백. 목록의 아래 여백으로 쓴다
  ```
  `(tabs)/_layout.tsx`는 `<Tabs screenOptions={{headerShown:false}} tabBar={(props) => <FloatingTabBar … />}>`로 BottomTabBarProps의 `state.routes`/`state.index`/`navigation.navigate`를 연결만 한다(로직 없음).
- 아이콘 이름(Material Symbols Outlined, weight 400, 24px 경로): `home`, `search`, `shok`(motion_play), `records`(lab_profile 또는 시안과 가장 비슷한 클립보드 막대), 이미 있는 `person`(채운 것이 없으면 person filled 추가 `personFill`). 탭 순서: 홈(`index`), 검색(`search`), 쇽(`shok`), 프로필(`profile`), 나의 기록(`records`).
- 문구: `common.tabs.home/search/shok/profile/records` = ko "홈/검색/쇽/프로필/나의 기록", ja "ホーム/検索/SHOK/プロフィール/マイ記録"(쇽의 일본어 표기는 사용자 확인 전까지 SHOK). 준비 중 화면: `common.comingSoon` = ko "준비 중이에요", ja "準備中です".

- [ ] **Step 1: 실패하는 테스트** (`floating-tab-bar.test.tsx`)
  - 항목 5개를 주면 `getAllByRole('tab')` 5개, 각 `accessibilityLabel`이 label.
  - `activeKey='index'`인 탭만 `accessibilityState.selected === true`.
  - `'검색'` 탭을 누르면 `onPress('search')`.
- [ ] **Step 2: 실패 확인** · **Step 3: 구현** — 시안: 흰 면(`colors.surface`), 둥근 모서리 `radius.full`, 옅은 그림자(`colors.shadow`, 투명도 0.08), 좌우 `layout.screenMargin`, 화면 아래 안전 영역 위에 `position:'absolute'`. 아이콘 28dp, 선택은 `colors.accent`, 나머지 `colors.text`. 아이콘 SVG 경로는 Material Symbols 사이트에서 받는다(허락된 출처).
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 라우트 연결** — 파일 이동, 루트 가드 변경, 준비 중 탭 4개는 `<Screen><EmptyView title={t('common.comingSoon')} /></Screen>`만 렌더링.
- [ ] **Step 6: `navigation.test.tsx` 수정** — 두 번째 테스트의 `findByText('홈')`을 `findByRole('tab', { name: '홈', selected: true })`로 바꾸고, 라우터 상태 검사는 루트 Stack의 routes 길이 1로 유지. 실행해서 PASS.

### Task 5: 홈 API와 쿼리

**Files:**

- Create: `src/features/home/types.ts`, `src/features/home/api.ts`, `src/features/home/queries.ts`
- Test: `src/features/home/api.test.ts`, `src/features/home/queries.test.tsx`

**Interfaces:**

- Produces (`types.ts`):
  ```ts
  export type MediaType = 'PHOTO' | 'VIDEO';
  export type HomePost = {
    id: number;
    createdAt: string;
    author: { userId: number; nickname: string | null; profile_image_url: string | null } | null;
    location: { address: string | null } | null;
    dataSource: { provider: string | null; deviceName: string | null } | null;
    activity: { title: string | null; body: string | null; tags: string[] } | null;
    media: { id: number; url: string; thumbnailUrl: string | null; type: MediaType }[];
    stats: {
      distanceKm: number | null;
      elevGainM: number | null;
      caloriesCal: number | null;
    } | null;
    map: { encodedPolyline: string | null; start: LatLng | null; end: LatLng | null } | null;
    social: {
      likeCount: number;
      commentCount: number;
      isLiked: boolean;
      url: string | null;
    } | null;
  };
  export type HomeFeedPage = {
    activitySimples: HomePost[];
    page: number;
    size: number;
    hasNext: boolean;
  };
  export type MyProfile = { nickName: string; profileImage: string | null };
  ```
  (`LatLng`는 Task 2의 `map-image.ts`에서 import)
- Produces (`api.ts`): `getHomeFeed(page: number, size = HOME_FEED_PAGE_SIZE): Promise<HomeFeedPage>`(`GET /api/v2/post/home`, params `{page, size}`), `likePost(id)`, `unlikePost(id)`: `Promise<void>`(`POST`/`DELETE /api/v1/post/{id}/like`), `getMyProfile(): Promise<MyProfile>`(`GET /api/v1/users/me`). `HOME_FEED_PAGE_SIZE = 20`.
- Produces (`queries.ts`): `homeKeys = { all: ['home'], feed: () => [...all,'feed'], me: () => [...all,'me'] }`; `useHomeFeed()`(useInfiniteQuery, `initialPageParam: 0`, `getNextPageParam: (last) => last.hasNext ? last.page + 1 : undefined`); `useMyProfile()`; `useToggleLike()` → `mutate({ postId, liked })`(`liked`는 누른 뒤 원하는 상태).

- [ ] **Step 1: 실패하는 테스트**
  - api: 각 함수가 `apiClient`의 올바른 메서드, 경로, params로 부른다(`jest.mock('@/shared/api/client')`, 기존 `features/terms/api` 테스트 방식).
  - queries(`retry:false`, `gcTime:Infinity`, `afterEach clear()`):
    - `useHomeFeed`: 첫 페이지 `hasNext:true` → `fetchNextPage()`가 `getHomeFeed(1)` 호출; `hasNext:false`면 `hasNextPage === false`.
    - `useToggleLike`: `{postId:1, liked:true}` → 캐시의 그 글이 즉시 `isLiked:true`, `likeCount+1`(`likePost` 응답 전에 확인); `unlikePost`/`likePost`가 실패하면 원래 값으로 되돌아가고 `onError`가 불린다; 같은 글을 `true` → `false`로 빠르게 두 번 누르면 캐시는 `isLiked:false`, 처음 수.
    - `social`이 null인 글을 누르면 아무것도 바꾸지 않는다.
- [ ] **Step 2: 실패 확인** · **Step 3: 구현** — 낙관적 업데이트는 `onMutate`에서 `cancelQueries` → 이전 데이터 저장 → `setQueryData`로 그 글만 바꾸고, `onError`에서 되돌리고, `onSettled`에서는 다시 불러오지 않는다(목록이 통째로 다시 받아지지 않게).
- [ ] **Step 4: 통과 확인**

### Task 6: 글 한 개 컴포넌트

**Files:**

- Create in `src/features/home/components/`: `post-header.tsx`, `media-carousel.tsx`, `route-map-image.tsx`, `post-actions.tsx`, `post-text.tsx`, `workout-stats.tsx`, `post-item.tsx`
- Test: `src/features/home/components/post-item.test.tsx`, `route-map-image.test.tsx`
- Modify: `src/shared/ui/icon.tsx`(아이콘 추가), `src/shared/i18n/locales/{ko,ja}/home.json`

**Interfaces:**

- Consumes: Task 2(`getMapboxConfig`, `fitViewport`, `projectToImage`, `buildStaticMapUrl`, `decodePolyline`), Task 3(`formatDateTimeDot`, `formatDistanceKm`, `formatCount`), Task 5(`HomePost`).
- Produces: `PostItem(props: { post: HomePost; width: number; onToggleLike: (postId: number, liked: boolean) => void }): JSX.Element`.
- 아이콘: `notifications`, `moreVert`, `locationOn`, `favorite`, `favoriteFill`, `share`, `route`(conversion_path), `elevation`(landscape 계열 산 모양), `localFireDepartment`, `playCircle`(동영상 썸네일 위). 말풍선은 기존 `sms`.
- 문구(`home.*`, ko/ja): `more`("더보기"), `moreOptions`("더 보기 메뉴"), `like`, `unlike`, `comment`, `share`, `distance`, `elevation`, `calories`, `mapStart`("START"), `mapFinish`("FINISH"), `mediaPosition`("{{n}} / {{total}}"), `routeMap`("경로 지도").
- 배치(스펙의 텍스트 스케치): 머리(작성자 사진 36dp 원 · 닉네임 `s` · 아래 줄 `xs` `colors.textSecondary`로 "날짜 • 시간 · 핀 주소" · 오른쪽 ⋮), 미디어(화면 가로 `width` 정사각형, 사진 → 동영상 썸네일 → 지도 순, 가로 `FlatList pagingEnabled`, 두 장 이상이면 아래 점), 행동 줄(하트+수, 말풍선+수, 오른쪽 공유), 제목 `m` 한 줄, 본문 `s` 두 줄 + "더보기"를 누르면 전부, 운동 기록 한 줄(`xs`, 아이콘 `colors.accent`, 값이 있는 것만 `·`로 이음, 기기 이름 앞 `colors.success` 점). ⋮, 말풍선은 지금 동작 없음.
- 공유: `Share.share({ message: social.url })`(react-native). url이 없으면 버튼을 숨긴다.

- [ ] **Step 1: 실패하는 테스트** (`post-item.test.tsx`, 기본 글 하나를 만드는 `makePost(overrides)` 도우미)
  - 닉네임, `formatDateTimeDot(post.createdAt)`의 값(테스트 환경 시간대에 묶이지 않게 같은 함수로 기댓값을 만든다), 주소, 제목, 운동 기록 `'227.9'`, `'2,227'`, `'2,345'`, `'Garmin Edge 840'`이 보인다.
  - 좋아요 버튼(`accessibilityLabel` `home.like`)을 누르면 `onToggleLike(1, true)`; `isLiked:true`인 글은 라벨이 `home.unlike`, 누르면 `onToggleLike(1, false)`.
  - 공유를 누르면 `Share.share`가 `{ message: social.url }`로 불린다(`jest.spyOn(Share, 'share')`).
  - 숨김: `location:null` → 핀 아이콘·주소 없음; `stats:null, dataSource:null` → 운동 기록 줄 없음(`queryByTestId('workout-stats')` null); `media:[], map:null` → `queryByTestId('media-carousel')` null; 사진 1장, 지도 없음 → 장 표시 점 없음; `author:null, activity:null, social:null` → 렌더링이 던지지 않고 좋아요 수 `0`.
  - 본문이 길 때 "더보기"를 누르면 `numberOfLines`가 사라진다(본문 Text의 props 확인).
  - `route-map-image.test.tsx`: 토큰이 없으면(`getMapboxConfig` → null) 아무것도 그리지 않는다; 있으면 `expo-image`의 `source.uri`가 `https://api.mapbox.com/`로 시작하고, START/FINISH 꼬리표의 `left/top`이 `projectToImage(start/end)` 값과 같다.
  - 미디어 조합: 사진 2장 + 지도 → 장 3개, 지도가 마지막; 사진 0장 + 지도 → 장 1개(지도).
- [ ] **Step 2: 실패 확인** · **Step 3: 구현** · **Step 4: 통과 확인**

### Task 7: 홈 화면

**Files:**

- Modify: `src/features/home/home-screen.tsx`
- Create: `src/features/home/components/home-header.tsx`
- Test: `src/features/home/home-screen.test.tsx`
- Modify: `src/shared/i18n/locales/{ko,ja}/home.json`(`emptyTitle` "아직 볼 글이 없어요", `notifications` "알림", `myProfile` "내 프로필"), 필요 없어진 `home.title` 삭제

**Interfaces:**

- Consumes: Task 4 `useFloatingTabBarInset`, Task 5 `useHomeFeed`, `useMyProfile`, `useToggleLike`, Task 6 `PostItem`, `BrandLogo`(크기는 헤더용으로 시안 로고 높이 약 16dp, 필요하면 `BrandLogo`에 size prop 추가), `LoadingView`, `ErrorView`, `EmptyView`, `useToast`.
- 헤더: 왼쪽 로고, 오른쪽 내 프로필 사진(32dp 원, 없으면 `person` 아이콘)과 알림 종(동작 없음, 빨간 점 없음). 목록과 함께 스크롤된다(`ListHeaderComponent`).
- 목록: `FlatList`, `keyExtractor = String(id)`, `onEndReached`는 `hasNextPage && !isFetchingNextPage`일 때만 `fetchNextPage`, `onEndReachedThreshold 0.5`, `RefreshControl`(당겨서 `refetch`), 아래 여백 `useFloatingTabBarInset()`, 다음 페이지 로딩 중이면 바닥에 `ActivityIndicator`. 글 사이 구분선 `colors.border` 1px.
- 좋아요 실패: `toast.show(getErrorMessage(error))`.

- [ ] **Step 1: 실패하는 테스트** (api 모듈을 mock, Providers 래퍼는 `terms-screen.test.tsx` 방식)
  - 처음엔 `LoadingView`(로딩 문구), 응답 뒤 글 닉네임이 보인다.
  - 빈 목록 → `home.emptyTitle`.
  - 실패 → `ErrorView`, "다시 시도"를 누르면 `getHomeFeed`가 다시 불린다.
  - 목록 끝(`fireEvent(list, 'onEndReached')`)에서 `hasNext:true`면 `getHomeFeed(1)`, `false`면 다시 부르지 않는다.
  - 좋아요가 실패하면 토스트에 에러 문구.
- [ ] **Step 2: 실패 확인** · **Step 3: 구현** · **Step 4: 통과 확인**

### Task 8: 문서, 설정, 시뮬레이터 확인

**Files:**

- Create: `docs/adr/0007-home-feed-tabs-and-static-map.md`(스펙의 "방법" 표 두 개를 결정 기록 형식으로: 맥락, 결정, 검토한 대안, 결과, 다시 볼 것 — 쇽 등 탭별 설계, 정적 이미지 요청 수 비용)
- Modify: `.env.example`(`EXPO_PUBLIC_MAPBOX_TOKEN=` 빈 값, `EXPO_PUBLIC_MAPBOX_STYLE=` 주석: "Mapbox 공개 토큰(pk.)은 원래 앱에 들어가는 값이라 여기에 둔다. 비밀 토큰(sk.)은 넣지 않는다"), `CLAUDE.md`(탭 구조 `src/app/(tabs)`, 목록 아래 여백은 `useFloatingTabBarInset`, Mapbox 이미지 규칙과 ADR-0007 링크)

- [ ] **Step 1:** 문서와 `.env.example` 수정.
- [ ] **Step 2:** 전체 확인 — typecheck, lint, format:check, 전체 jest. 모두 통과.
- [ ] **Step 3:** 개발 서버를 `--clear`로 다시 띄우고(env 값이 바뀌므로) iOS 시뮬레이터에서 앱을 다시 연다. 로그인은 사용자가 한다. 홈 스크린샷을 찍어 시안의 아이콘·색·글자 크기와 스펙의 배치 스케치와 비교하고, 탭 5개를 눌러 이동, 사진 넘기기, 좋아요, 당겨서 새로고침을 확인한다. 토큰이 아직 없으면 지도 장이 빠진 것을 확인하고 사용자에게 알린다.
