# 글 상세 지도·사진 전체 화면과 기록 바텀시트 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 글 상세에서 지도·사진 아래 내용을 세 높이(아래·중간·위)에서 멈추는 바텀시트로 바꿔, 시트를 내리면 지도·사진이 전체 화면이 되게 한다.

**Architecture:** 지도·사진(PostHero)은 화면 뒤에 깔고, 그 위에 `@gorhom/bottom-sheet`를 화면 안(라우트 아님)에 둔다. 시트 윗변 위치(`animatedPosition`)를 공유 값으로 받아 사진은 매 프레임 `translateY`로 옮기고, 지도는 시트가 멈출 때만 카메라 아래 여백을 바꾼다. 높이·위치 계산은 순수 함수 파일 하나에 모은다.

**Tech Stack:** Expo SDK 58, `@gorhom/bottom-sheet` 5, `react-native-reanimated` 4, `@rnmapbox/maps` 10.3, Jest + RNTL v14.

**Spec:** `docs/superpowers/specs/2026-12-13-post-detail-media-sheet-design.md`

## Global Constraints

- 색 값 금지, `useTheme()`의 색만. 시트 바탕 `colors.surface`, 손잡이 `colors.textDisabled`(댓글 시트와 같음), 모서리 `radius.lg`.
- 화면 문구는 `t()`만, ko·ja 함께 추가. 일본어는 초안이라 PR 본문에 검토 필요라고 적는다.
- 지도·사진이 없는 글(`hasHero` false)은 지금 화면(일반 ScrollView, `hero-spacer`, 처음부터 띠) 그대로.
- 맨 위 영역 비율 `HERO_RATIO = 1.25`(화면 가로 × 1.25)는 그대로.
- 지도 여백 `MAP_PADDING = 48`, 위 여백은 지금처럼 `insets.top + 48`.
- 테스트는 대상 옆 `<이름>.test.ts(x)`, `render`·`userEvent`는 `await`.
- 끝내기 전 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` 통과.

## Review Focus

1. 지도를 손으로 옮긴 뒤 좋아요 등으로 화면이 다시 그려져도 지도가 처음 위치로 튀지 않아야 한다 → Task 2에 "같은 props로 다시 그리면 카메라 값이 같은 객체" 테스트.
2. 그래프를 끌기 시작한 첫 순간에 시트가 같이 끌려 올라가면 안 된다(상태 갱신이 한 박자 늦다) → Task 5 테스트로 잠금 prop을 확인하고, 시뮬레이터에서 직접 끌어 본다.
3. 시트가 위에 있는 채로 댓글 시트를 열고 닫아도 시트는 위에 그대로, 동영상은 멈춘 채여야 한다 → Task 5 "위에서는 동영상을 틀지 않는다" 테스트.
4. 사진만 있는 글, 지도만 있는 글도 아래 상태에서 제대로 보여야 한다(바꾸기 버튼 없음) → Task 3 기존 테스트를 새 props로 유지.
5. 작은 화면(iPhone SE, 높이 667)에서도 중간 높이가 아래 높이보다 커야 한다 → Task 1 `sheetSnapPoints` 테스트에 667 경우.

---

### Task 1: 시트 높이·위치 계산 순수 함수

**Files:**

- Create: `src/features/post-detail/media-sheet-layout.ts`
- Test: `src/features/post-detail/media-sheet-layout.test.ts`

**Interfaces:**

- Produces:
  - `export const SHEET_INDEX = { peek: 0, mid: 1, full: 2 } as const; export type SheetIndex = 0 | 1 | 2;`
  - `export const SHEET_HANDLE_HEIGHT = 25;` // 손잡이 위 여백 8 + 손잡이 5 + 아래 여백 12
  - `export function sheetSnapPoints(input: { containerHeight: number; heroHeight: number; topInset: number; bottomInset: number }): [number, number, number]` — 시트 높이(아래에서 잰 값) 오름차순 `[SHEET_HANDLE_HEIGHT + bottomInset, containerHeight - heroHeight, containerHeight - topInset]`.
  - `export function photoOffset(sheetTop: number, heroHeight: number): number` — worklet. `max(0, (sheetTop - heroHeight) / 2)`. 중간(sheetTop = heroHeight)에서 0, 내려갈수록 시트 위 공간 `[0, sheetTop]`의 세로 가운데.
  - `export function toggleTop(sheetTop: number): number` — worklet. `sheetTop - 40 - 12`(바꾸기 버튼 한 변 40, 여백 12).
  - `export function mapBottomInset(index: SheetIndex, snapPoints: [number, number, number]): number` — `snapPoints[Math.min(index, 1)]`. 위에서는 지도가 가려지니 중간 값을 그대로 쓴다.

- [ ] **Step 1: 실패하는 테스트**

```ts
describe('sheetSnapPoints', () => {
  test('아래는 손잡이 + 홈 표시줄, 중간은 4:5 아래, 위는 상태 표시줄 아래', () => {
    expect(
      sheetSnapPoints({ containerHeight: 874, heroHeight: 503, topInset: 62, bottomInset: 34 }),
    ).toEqual([59, 371, 812]);
  });
  test('iPhone SE(667)에서도 중간이 아래보다 크다', () => {
    const [peek, mid] = sheetSnapPoints({
      containerHeight: 667,
      heroHeight: 469,
      topInset: 20,
      bottomInset: 0,
    });
    expect(mid).toBeGreaterThan(peek);
  });
});
describe('photoOffset', () => {
  test('중간에서는 0, 시트 위 공간 가운데로, 위로 올라가도 음수가 아니다', () => {
    expect(photoOffset(503, 503)).toBe(0);
    expect(photoOffset(815, 503)).toBe(156);
    expect(photoOffset(62, 503)).toBe(0);
  });
});
test('toggleTop은 시트 윗변 12 위에 버튼(40)을 둔다', () => {
  expect(toggleTop(503)).toBe(451);
});
test('mapBottomInset은 위에서 중간 값을 쓴다', () => {
  expect(mapBottomInset(0, [59, 371, 812])).toBe(59);
  expect(mapBottomInset(1, [59, 371, 812])).toBe(371);
  expect(mapBottomInset(2, [59, 371, 812])).toBe(371);
});
```

- [ ] **Step 2: 실패 확인** — `npx jest src/features/post-detail/media-sheet-layout.test.ts` → 모듈 없음으로 FAIL
- [ ] **Step 3: 구현** — 위 Interfaces 그대로. `photoOffset`, `toggleTop`은 첫 줄에 `'worklet';`. 상수마다 무엇을 잰 값인지 주석.
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS
- [ ] **Step 5: 커밋** — `feat: 글 상세 시트 높이와 위치 계산`

### Task 2: RouteMap — 화면 전체 지도, 시트 높이만큼 아래 여백

**Files:**

- Modify: `src/features/post-detail/components/route-map.tsx`
- Test: `src/features/post-detail/components/route-map.test.tsx`

**Interfaces:**

- Consumes: 없음
- Produces: `RouteMap` props에서 `onTouchingChange`를 지우고 `bottomInset?: number`(기본 0)를 더한다. 카메라 아래 여백 = `bottomInset + MAP_PADDING`.

동작:

- `Camera`에 `defaultSettings` 대신 같은 카메라 값을 props로 직접 펼친다(`<Camera {...camera} animationDuration={...} />`). 처음은 0, 그 뒤 바뀔 때 300.
- 카메라 값은 `useMemo`로 만든다(키: `encoded_polyline`, `width`, `height`, `insets.top`, 맞출 아래 여백). 그래야 다른 이유로 다시 그려질 때 같은 객체가 가서 지도가 튀지 않는다.
- 지도에 한 번이라도 손가락이 닿으면(`onTouchStart`) 그 뒤로는 `bottomInset`이 바뀌어도 맞출 아래 여백을 그 순간 값에 고정한다(설계 문서: 사람이 옮긴 뒤엔 다시 맞추지 않는다).
- `tooClose`(확대 16 한도) 계산에도 같은 아래 여백을 쓴다.

- [ ] **Step 1: 테스트 고치기/추가**
  - 기존 "카메라는 경로 전체에 여백 48…" 테스트를 `screen.getByTestId('map-camera').props.bounds`로 읽게 바꾼다(값은 같음, `paddingBottom: 48`).
  - 기존 "지도에 손가락이 닿아 있는 동안을 알려 준다" 테스트는 지운다.
  - 추가: `'아래 여백은 bottomInset + 48이고, 바뀌면 다시 맞춘다'` — `bottomInset={371}`로 그려 `bounds.paddingBottom === 419`, `rerender`로 `bottomInset={59}` → `107`.
  - 추가: `'지도를 만진 뒤에는 bottomInset이 바뀌어도 다시 맞추지 않는다'` — `fireEvent(screen.getByLabelText('경로 지도'), 'touchStart')` 후 `bottomInset` 59 → `paddingBottom`은 419 그대로.
  - 추가: `'같은 props로 다시 그리면 카메라 값이 같은 객체다'` — rerender 전후 `props.bounds`가 `toBe`로 같다.
- [ ] **Step 2: 실패 확인** — `npx jest src/features/post-detail/components/route-map.test.tsx` FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat: 글 상세 지도를 시트 높이에 맞춰 경로를 맞춤`

### Task 3: PostHero — 지도는 전체, 사진은 4:5로 시트 따라 이동

**Files:**

- Modify: `src/features/post-detail/components/post-hero.tsx`
- Test: `src/features/post-detail/components/post-hero.test.tsx`

**Interfaces:**

- Consumes: `photoOffset`, `toggleTop` (Task 1), `RouteMap`의 `bottomInset` (Task 2)
- Produces: 새 props

```ts
type PostHeroProps = {
  map: PostDetail['map'];
  images: DetailMedia[];
  width: number; // 화면 가로
  heroHeight: number; // 사진 칸 세로(가로 × 1.25)
  containerHeight: number; // 지도 세로(화면 전체)
  sheetTop: SharedValue<number>; // 시트 윗변의 화면 기준 y
  mapBottomInset: number; // RouteMap bottomInset으로 넘김
  videoActive?: boolean;
};
```

`height`, `onMapTouchingChange`는 지운다.

동작:

- 바깥 View는 `width × containerHeight`, 바탕 `colors.surface`(사진 위아래 남는 곳).
- 지도 층: `width × containerHeight`.
- 사진 층: `width × heroHeight`, 맨 위에 두고 `useAnimatedStyle(() => ({ transform: [{ translateY: photoOffset(sheetTop.value, heroHeight) }] }))`. `HeroLayer`의 보이기/가리기는 그대로.
- 바꾸기 버튼: `top: 0`에 두고 `translateY: toggleTop(sheetTop.value)`(Animated.View로 감싼다).

- [ ] **Step 1: 테스트 고치기** — 기존 테스트 모두 새 props로 렌더(`width={360} heroHeight={450} containerHeight={800} sheetTop={{ value: 450 }} mapBottomInset={350}`; 목의 `useSharedValue`처럼 `{ value }` 객체). 추가: `'지도는 화면 전체 높이, 사진은 4:5 높이로 그린다'` — `screen.getByLabelText('경로 지도')`가 `{ height: 800 }`, `photo-pager`가 `{ height: 450 }`.
- [ ] **Step 2: 실패 확인** — `npx jest src/features/post-detail/components/post-hero.test.tsx` FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat: 글 상세 사진이 시트를 따라 내려가게 함`

### Task 4: DetailSheet — 세 높이 시트와 손잡이

**Files:**

- Create: `src/features/post-detail/components/detail-sheet.tsx`
- Test: `src/features/post-detail/components/detail-sheet.test.tsx`
- Modify: `jest.setup.ts` (gorhom 목의 `useImperativeHandle`에 `snapToIndex: (index: number) => props.onChange?.(index)` 추가, `onChange` 타입도)
- Modify: `src/shared/i18n/locales/ko/postDetail.json` (`"showRecords": "기록 보기"`), `src/shared/i18n/locales/ja/postDetail.json` (`"showRecords": "記録を見る"`)

**Interfaces:**

- Consumes: `SHEET_INDEX`, `SheetIndex`, `SHEET_HANDLE_HEIGHT` (Task 1)
- Produces:

```ts
type DetailSheetProps = {
  snapPoints: [number, number, number];
  sheetTop: SharedValue<number>; // BottomSheet animatedPosition으로 넘김
  onIndexChange: (index: SheetIndex) => void;
  locked: boolean; // true면 끌기·스크롤을 막는다(그래프 끄는 중)
  children: ReactNode;
};
export function DetailSheet(props: DetailSheetProps): JSX.Element;
```

동작:

- `BottomSheet`: `index={SHEET_INDEX.mid}`, `snapPoints`, `animatedPosition={sheetTop}`, `enableDynamicSizing={false}`, `enablePanDownToClose={false}`, `enableContentPanningGesture={!locked}`, `onChange`에서 내부 index 상태와 `onIndexChange`를 갱신, `backgroundStyle={{ backgroundColor: colors.surface, borderRadius: radius.lg }}`.
- 손잡이(`handleComponent`, 한 번만 만든다): 높이 `SHEET_HANDLE_HEIGHT`, 36×5 손잡이 `colors.textDisabled`. 아래 상태일 때만 `Pressable`(`accessibilityRole="button"`, `accessibilityLabel={t('postDetail.showRecords')}`), 누르면 `ref.current?.snapToIndex(SHEET_INDEX.mid)`. 손잡이 크기 상수는 댓글 시트와 같은 값을 쓰고 주석을 단다.
- 본문: `BottomSheetScrollView testID="detail-scroll"`, `scrollEnabled={!locked}`, `contentContainerStyle={{ paddingBottom: 40, gap: 20 }}`(지금 화면의 `content`).

- [ ] **Step 1: 실패하는 테스트**
  - `'중간 높이로 열고, 끌어서 닫히지 않는다'` — `bottom-sheet`가 `index: 1`, `enablePanDownToClose: false`, `snapPoints` 그대로.
  - `'잠그면 끌기와 스크롤을 막는다'` — `locked`면 `enableContentPanningGesture: false`, `detail-scroll`의 `scrollEnabled: false`.
  - `'아래 상태에서 손잡이를 누르면 중간으로 올라오고 onIndexChange(1)'` — `fireEvent(sheet, 'change', 0)` 뒤 `user.press(getByRole('button', { name: '기록 보기' }))` → `onIndexChange` 마지막 호출 `1`. 중간에서는 그 버튼이 없다.
- [ ] **Step 2: 실패 확인** — `npx jest src/features/post-detail/components/detail-sheet.test.tsx` FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — 이 파일과 `npx jest src/features/comments`(목 바꾼 영향) 둘 다 PASS
- [ ] **Step 5: 커밋** — `feat: 글 상세 기록 시트`

### Task 5: 글 상세 화면에 잇기

**Files:**

- Modify: `src/features/post-detail/post-detail-screen.tsx`
- Test: `src/features/post-detail/post-detail-screen.test.tsx`
- Modify: `CLAUDE.md` (바텀시트 항목 끝에 한 줄: 화면에 붙어 있는 시트(글 상세 기록 시트)는 라우트 없이 `@gorhom/bottom-sheet`를 화면 안에 둔다 — `features/post-detail/components/detail-sheet.tsx`)

**Interfaces:**

- Consumes: Task 1~4 전부

동작:

- 본문(작성자 줄 ~ 그래프)은 지금 JSX를 그대로 한 변수로 두고, 맨 위 영역이 있으면 `DetailSheet` 안에, 없으면 지금 ScrollView 안에 둔다. 맨 위 영역이 있을 때 본문 첫머리의 `PostHero`/`hero-spacer` 자리는 없다(작성자 줄이 시트 맨 위).
- 화면 높이는 `useWindowDimensions().height`, `heroHeight = Math.round(width * HERO_RATIO)`, `snapPoints = sheetSnapPoints({...})`, `sheetTop = useSharedValue(heroHeight)`, `sheetIndex` 상태(처음 `SHEET_INDEX.mid`).
- 맨 위 영역이 있을 때: `PostHero`를 `StyleSheet.absoluteFill`로 깔고(`mapBottomInset={mapBottomInset(sheetIndex, snapPoints)}`), 그 위에 `DetailSheet`(`locked={chartScrubbing}`), 띠는 `sheetIndex === SHEET_INDEX.full`일 때만, 뒤로 가기는 맨 위.
- `videoActive = focused && appActive && sheetIndex !== SHEET_INDEX.full`.
- `mapTouching`, `handleMapTouching`, `pastHero`, `handleScroll`, `stripAt`은 맨 위 영역이 있는 경로에서 쓰지 않으니 지운다. 맨 위 영역이 없는 경로는 처음부터 띠가 있어서 스크롤 감지가 필요 없다.

- [ ] **Step 1: 테스트 고치기/추가**
  - "상태 표시줄 배경 띠 / 맨 위 영역이 있으면…" → `'맨 위 영역이 있으면 시트가 위까지 올라갔을 때만 띠가 있다'`: 처음 띠 없음, `fireEvent(screen.getByTestId('bottom-sheet'), 'change', 2)` → 띠 `{ height: INSET_TOP }`, `'change', 1` → 없음.
  - "지도에 손가락이 닿아 있는 동안은…" 테스트는 지운다.
  - "그래프를 끌어 값을 보는 동안은…" → 끄는 동안 `bottom-sheet`의 `enableContentPanningGesture: false`와 `detail-scroll`의 `scrollEnabled: false`, 놓으면 둘 다 true.
  - 추가 `'시트 높이는 아래(손잡이), 중간(4:5 아래), 위(상태 표시줄 아래)다'` — `renderScreenWithInsets()`로 `bottom-sheet`의 `snapPoints`가 `sheetSnapPoints`와 같은 값(화면 크기·여백으로 계산한 숫자를 직접 적는다).
  - 추가 `'시트가 위에 있으면 동영상을 틀지 않는다'` — 동영상 하나인 글(`post-hero.test.tsx`의 VIDEO 예시), 지도 없음. 처음 `play` 호출됨, `'change', 2` 뒤 `pause` 호출됨.
  - 추가 `'시트가 아래로 내려가면 지도 아래 여백을 시트 높이에 맞춘다'` — 지도 있는 글, `map-camera`의 `bounds.paddingBottom`이 처음 `snapPoints[1] + 48`, `'change', 0` 뒤 `snapPoints[0] + 48`.
  - 맨 위 영역이 없는 글 테스트(띠, `hero-spacer`)는 그대로 통과해야 한다.
- [ ] **Step 2: 실패 확인** — `npx jest src/features/post-detail` FAIL
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — `npx jest src/features/post-detail` PASS
- [ ] **Step 5: 전체 확인** — `npm run typecheck && npm run lint && npm run format:check && npm test` 모두 통과
- [ ] **Step 6: 커밋** — `feat: 글 상세 지도·사진을 시트로 내려 전체 화면으로 봄`

### Task 6: 시뮬레이터 확인

- [ ] **Step 1:** `npm run dev:sim`으로 이 worktree 시뮬레이터(`tooplay-exercise-detail-bottom-sheet-cc7f7b`)를 띄우고 지도+사진 글, 사진만 있는 글, 지도·사진 없는 글을 연다.
- [ ] **Step 2:** 세 높이(아래·중간·위)에서 끌기, 본문 스크롤로 올리기, 맨 위에서 당겨 내리기, 아래에서 손잡이 누르기, 그래프 끌기(시트가 안 움직임), 지도 옮긴 뒤 좋아요 눌러도 지도가 안 튐을 확인한다.
- [ ] **Step 3:** 세 높이마다 라이트·다크 스크린샷(`xcrun simctl io <내 기기> screenshot`, 다크는 `xcrun simctl ui <내 기기> appearance dark` 후 되돌림). 이상하면 고치고 Task 5 Step 5를 다시 돌린다.
