# 팔로워·팔로잉·친구 목록 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 프로필의 팔로워·팔로잉·친구 숫자를 누르면 세 탭(검색, 무한 목록, X로 관계 정리)이 있는 화면을 연다.

**Architecture:** 새 기능 폴더 `features/follows/`. 화면은 하나(`app/follows.tsx?tab=`)이고, 가로 `FlatList`(pagingEnabled)에 탭 세 장을 두고 탭마다 검색어와 `useInfiniteQuery`를 따로 가진다. X는 `useMutation`으로 그 줄을 캐시에서 먼저 빼고, 끝나면 목록과 `me`를 다시 받는다.

**Tech Stack:** Expo SDK 58, expo-router, TanStack Query v5, react-i18next, RNTL v14, jest.

**Spec:** `docs/superpowers/specs/2026-12-12-follow-lists-design.md`

## Global Constraints

- 의존은 `app → features → shared`만. `features/profile`은 `features/follows`를 import하지 않는다(경로 문자열로 연다).
- 색은 `useTheme()`의 `colors`만, 글자는 `typography`(AppText variant), 간격은 `spacing`/`layout`. 색 값 직접 금지, `fontWeight` 금지.
- 화면 문구는 `t()`. 새 파일 `shared/i18n/locales/{ko,ja}/follows.json`을 `resources.ts`에 둘 다 등록. 두 기능 이상 쓰는 문구(취소, 뒤로 가기, 확인)는 `common.*`를 쓴다.
- 쿼리 키는 `features/follows/queries.ts` 안에서만 만든다. 커서는 받은 `nextCursor`를 그대로 넘기고 끝은 `hasNext`.
- 에러 표시는 `getErrorMessage(error)` + `useToast`, 로딩·에러·빈 화면은 `LoadingView`/`ErrorView`/`EmptyView`.
- 파일 이름 kebab-case, named export(라우트 파일만 default). 테스트는 대상 옆 `<이름>.test.ts(x)`, `render`/`userEvent`는 `await`.
- 브랜치 이름은 `feat/follow-lists`.
- 끝내기 전 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` 통과.

## Review Focus

1. 검색 중에 X로 지운 줄은 검색 목록에서도, 검색어 없는 목록에서도 바로 사라져야 한다 → Task 2 테스트 `remove는 그 탭의 모든 검색어 목록에서 줄을 뺀다`.
2. 빠르게 타이핑하면 마지막 검색어로 한 번만 불러야 한다 → Task 2 `useDebouncedValue` 테스트.
3. 지우기에 실패하면 줄이 되돌아오고 토스트가 떠야 한다 → Task 2 롤백 테스트, Task 4 화면 테스트.
4. 지운 뒤 탭 숫자가 줄어야 한다(`me` 다시 받기) → Task 2 `me` 무효화 테스트.
5. 잘못된 `tab` 파라미터로 열리면 팔로워 탭으로 연다 → Task 1 `toFollowTab` 테스트.
6. iOS 26 화면 전체 뒤로 가기 제스처가 탭 넘기기를 가로채면 안 된다 → 테스트로 못 잡는다. Task 5에서 `fullScreenGestureEnabled: false`, Task 6 시뮬레이터에서 확인.

---

### Task 0: 브랜치 이름

- [ ] `git branch -m feat/follow-lists` 후 `git branch --show-current`가 `feat/follow-lists`.

### Task 1: 타입과 API

**Files:**

- Create: `src/features/follows/types.ts`, `src/features/follows/api.ts`
- Test: `src/features/follows/api.test.ts`

**Interfaces — Produces:**

```ts
// types.ts
export type FollowTab = 'followers' | 'followings' | 'friends';
export const FOLLOW_TABS: readonly FollowTab[] = ['followers', 'followings', 'friends'];
/** 라우트 파라미터를 탭으로. 모르는 값이면 'followers' */
export function toFollowTab(value: unknown): FollowTab;
export type FollowStatus = 'NONE' | 'FOLLOWING' | 'FRIEND';
export type FollowUser = {
  userId: number;
  nickName: string;
  profileImage: string | null;
  statusMsg: string | null;
  followStatus: FollowStatus;
};
export type FollowPage = { items: FollowUser[]; nextCursor: number | null; hasNext: boolean };

// api.ts
export const FOLLOW_PAGE_SIZE = 20;
export function getFollowList(
  tab: FollowTab,
  options: { keyword?: string; cursor?: number },
): Promise<FollowPage>;
export function unfollow(userId: number): Promise<unknown>;
export function removeFollower(userId: number): Promise<unknown>;
```

- [ ] **Step 1: 실패하는 테스트** (`jest.mock('@/shared/api/client', () => ({ api: { get: jest.fn(), delete: jest.fn() } }))`)
  - `getFollowList는 탭마다 경로와 목록 이름이 달라도 items로 맞춘다`: `api.get`이 `{ followers: [u], nextCursor: 5, hasNext: true, size: 20 }`을 주면 `getFollowList('followers', {})`는 `{ items: [u], nextCursor: 5, hasNext: true }`. 같은 식으로 `followings`→`/api/v1/users/me/followings`(`data.followings`), `friends`→`/api/v1/users/me/friends`(`data.friends`).
  - `검색어는 앞뒤 공백을 빼고, 비면 보내지 않는다`: `getFollowList('followers', { keyword: '  ab ', cursor: 5 })` → `api.get('/api/v1/users/me/followers', { params: { keyword: 'ab', cursor: 5, size: 20 } })`; `keyword: '   '` → `params`에 `keyword` 키가 없다(`expect(params).not.toHaveProperty('keyword')`).
  - `unfollow는 DELETE /api/v1/users/{id}/unfollow, removeFollower는 DELETE /api/v1/users/me/followers/{id}`(id 7).
  - `toFollowTab`: `'followings'`→`'followings'`, `'friends'`→`'friends'`, `undefined`/`'x'`/`['friends']`→`'followers'`.
- [ ] **Step 2:** `npx jest src/features/follows/api.test.ts` → FAIL(모듈 없음).
- [ ] **Step 3:** 구현. 응답 타입은 탭별 키(`followers`/`followings`/`friends`)를 가진 객체로 받아 `items`로 옮긴다. `removeFollower` 위에 "백엔드에 요청한 API(설계 문서). 개발 서버에 올라오기 전까지는 404" 주석.
- [ ] **Step 4:** 같은 명령 → PASS.
- [ ] **Step 5:** 커밋 `팔로우 목록 API와 타입`.

### Task 2: 쿼리, 지우기, 검색어 지연

**Files:**

- Create: `src/features/follows/queries.ts`, `src/features/follows/use-debounced-value.ts`
- Test: `src/features/follows/queries.test.tsx`, `src/features/follows/use-debounced-value.test.ts`

**Interfaces:**

- Consumes: Task 1 전부, `meKeys` (`@/shared/api/me`).
- Produces:

```ts
export const followKeys = {
  all: ['follows'] as const,
  tab: (tab: FollowTab) => [...followKeys.all, tab] as const,
  list: (tab: FollowTab, keyword: string) => [...followKeys.tab(tab), keyword] as const,
};
export function useFollowList(tab: FollowTab, keyword: string); // useInfiniteQuery
/** followers 탭은 removeFollower, followings 탭은 unfollow. friends는 부르지 않는다 */
export function useRemoveFollow(
  tab: 'followers' | 'followings',
  options?: { onError?: (error: unknown) => void },
); // useMutation<unknown, unknown, number /* userId */>
export const SEARCH_DEBOUNCE_MS = 300;
export function useDebouncedValue<T>(value: T, delayMs: number): T;
```

- [ ] **Step 1: 실패하는 테스트** (클라이언트는 `retry: false`, `gcTime: Infinity`, `afterEach`에서 `clear()`. `profile/queries.test.tsx`와 같은 wrapper. `./api` 목)
  - `useFollowList는 첫 페이지를 커서 없이, 다음은 받은 nextCursor로 부르고 hasNext false면 멈춘다`: 호출 인자 `('friends', { keyword: 'ab', cursor: undefined })` → `('friends', { keyword: 'ab', cursor: 9 })`.
  - `remove는 그 탭의 모든 검색어 목록에서 줄을 뺀다`: 캐시에 `followKeys.list('followers', '')`, `followKeys.list('followers', 'a')` 두 목록에 userId 7이 있을 때 `mutate(7)` 직후(응답 전) 두 목록 모두 7이 없다. `followKeys.list('followings', '')`의 7은 그대로.
  - `실패하면 목록을 되돌리고 onError를 부른다`: `removeFollower`가 reject하면 두 목록에 7이 돌아오고 `onError`가 그 에러로 불린다.
  - `끝나면 follows 전체와 me를 무효화한다`: `queryClient.invalidateQueries` spy가 `{ queryKey: ['follows'] }`, `{ queryKey: ['me'] }`로 불린다(성공·실패 모두).
  - `followings 탭은 unfollow를 부른다`.
  - `useDebouncedValue`(fake timers): 값을 'a'→'ab'→'abc'로 100ms 간격으로 바꾸면 299ms까지 처음 값, 마지막 변경 뒤 300ms에 'abc'.
- [ ] **Step 2:** `npx jest src/features/follows/queries.test.tsx src/features/follows/use-debounced-value.test.ts` → FAIL.
- [ ] **Step 3:** 구현. 낙관적 삭제는 `cancelQueries({ queryKey: followKeys.tab(tab) })` → `getQueriesData`로 이전 값 보관 → `setQueriesData`로 모든 페이지에서 `userId` 제거. `onError`에서 보관한 값으로 되돌림, `onSettled`에서 `follows`와 `me` 무효화.
- [ ] **Step 4:** 같은 명령 → PASS.
- [ ] **Step 5:** 커밋 `팔로우 목록 쿼리와 지우기`.

### Task 3: 줄, 탭 줄, 탭 한 장

**Files:**

- Modify: `src/shared/ui/icon.tsx` (PATHS에 `close` 추가: `'m256-200-56-56 224-224-224-224 56-56 224 224 224-224 56 56-224 224 224 224-56 56-224-224-224 224Z'`)
- Create: `src/shared/i18n/locales/ko/follows.json`, `src/shared/i18n/locales/ja/follows.json`; Modify `src/shared/i18n/resources.ts`
- Create: `src/features/follows/components/follow-row.tsx`, `follow-tab-bar.tsx`, `follow-list-page.tsx`
- Test: `src/features/follows/components/follow-list-page.test.tsx`

**문구** (ko / ja):

| 키                                           | ko                                                                        | ja                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `follows.tabs.followers/followings/friends`  | 팔로워 / 팔로잉 / 친구                                                    | フォロワー / フォロー中 / 友達                                               |
| `follows.search`                             | 닉네임 검색                                                               | ニックネームで検索                                                           |
| `follows.removeFollower`                     | 팔로워 삭제                                                               | フォロワーを削除                                                             |
| `follows.removeFollowerConfirm`              | {{nickName}}님을 팔로워에서 삭제할까요?                                   | {{nickName}}さんをフォロワーから削除しますか？                               |
| `follows.unfollow`                           | 팔로우 취소                                                               | フォローをやめる                                                             |
| `follows.unfollowConfirm`                    | {{nickName}}님 팔로우를 취소할까요?                                       | {{nickName}}さんのフォローをやめますか？                                     |
| `follows.empty.followers/followings/friends` | 아직 팔로워가 없어요 / 아직 팔로우하는 사람이 없어요 / 아직 친구가 없어요 | まだフォロワーがいません / まだ誰もフォローしていません / まだ友達がいません |
| `follows.searchEmpty`                        | 검색 결과가 없어요                                                        | 検索結果がありません                                                         |

**Interfaces — Produces:**

```ts
/** 사진 44, 닉네임 m(SemiBold), 상태 메시지 s secondary 한 줄. onRemovePress가 있으면 오른쪽 끝 X(close, text, 접근성 라벨 removeLabel) */
export function FollowRow(props: {
  user: FollowUser;
  removeLabel?: string;
  onRemovePress?: (user: FollowUser) => void;
}): JSX.Element;
/** 탭 세 칸 + 지금 탭 아래 밑줄(scrollX를 따라 translateX) + 아래 구분선(border, hairline) */
export function FollowTabBar(props: {
  labels: readonly string[]; // "191 팔로워"처럼 이미 합친 문구
  index: number;
  scrollX: Animated.Value;
  pageWidth: number;
  onPress: (index: number) => void;
}): JSX.Element;
/** 검색창(secondaryButton 바탕, radius.full, search 아이콘) + 무한 목록. 검색어와 쿼리는 이 장이 가진다 */
export function FollowListPage(props: {
  tab: FollowTab;
  width: number;
  onRemovePress?: (user: FollowUser) => void; // friends 탭은 넘기지 않는다
}): JSX.Element;
```

- [ ] **Step 1: 실패하는 테스트** (`../api` 목, `setupI18n('ko')`, Providers는 profile 화면 테스트와 같은 모양)
  - `검색창에 입력하면 300ms 뒤 그 검색어로 다시 부른다`: fake timers. `userEvent.type(검색창, 'ab')` 후 `jest.advanceTimersByTime(300)` → `getFollowList`가 `('followers', { keyword: 'ab', cursor: undefined })`로 불림.
  - `줄에는 닉네임과 상태 메시지, 상태 메시지가 없으면 닉네임만`.
  - `onRemovePress가 있으면 X를 누를 때 그 사람을 넘기고, 없으면 X가 없다`: 라벨 `팔로워 삭제`인 버튼을 누르면 `onRemovePress(user)`; friends(onRemovePress 없음)는 `queryByLabelText('팔로워 삭제')`, `queryByLabelText('팔로우 취소')` 모두 null.
  - `빈 목록은 탭 문구, 검색 중 빈 목록은 검색 결과 없음`.
  - `불러오기 실패는 ErrorView, 다시 시도를 누르면 다시 부른다`.
- [ ] **Step 2:** `npx jest src/features/follows/components` → FAIL.
- [ ] **Step 3:** 구현. 목록은 `FlatList`(`onEndReachedThreshold` 0.5, 다음 페이지 중 하단 `ActivityIndicator`, `RefreshControl`로 그 탭 다시 받기), 페이지 사이 중복은 `userId` 기준으로 걸러 낸다(`shared/lib/unique`는 `id` 필드를 요구하니 이 파일 안 한 줄 함수). 검색창 높이 40, 줄 세로 여백 `spacing.sm`, 좌우 `layout.screenMargin`. 측정 값은 상수 + "사용자가 준 인스타그램 캡처 기준" 주석.
- [ ] **Step 4:** 같은 명령 + `npx jest src/shared/i18n` → PASS.
- [ ] **Step 5:** 커밋 `팔로우 목록의 줄, 탭 줄, 탭 한 장`.

### Task 4: 화면

**Files:**

- Create: `src/features/follows/follows-screen.tsx`
- Test: `src/features/follows/follows-screen.test.tsx`

**Interfaces:**

- Consumes: Task 1~3, `useMyProfile`.
- Produces: `export function FollowsScreen(props: { initialTab: FollowTab; onBack: () => void }): JSX.Element`

화면: `SafeAreaView edges={['top']}` → 머리(높이 52, 왼쪽 `chevronLeft` 버튼 라벨 `common.back`, 가운데 닉네임 `l`) → `FollowTabBar`(라벨 `${count.toLocaleString()} ${t('follows.tabs.<tab>')}`, 숫자는 `me`가 없으면 이름표만) → 가로 `FlatList`(data `FOLLOW_TABS`, `pagingEnabled`, `initialScrollIndex`, `getItemLayout`, `Animated.event`로 `scrollX`, 끝나면 `usePageIndex`로 index). 탭을 누르면 `scrollToIndex`. X를 누르면 `Alert.alert(confirm문구, undefined, [{ common.cancel, 'cancel' }, { 동작 이름, 'destructive', onPress: mutate(userId) }])`, 실패는 `toast.show(getErrorMessage(error))`.

- [ ] **Step 1: 실패하는 테스트** (`../api` 목, `@/shared/api/client`의 `api.get`을 `me`로 목 — profile 화면 테스트와 같은 방식, `Alert.alert` spy)
  - `머리에 내 닉네임, 탭에 숫자와 이름표`: `TaeTae`, `3 팔로워`, `7 팔로잉`, `2 친구`.
  - `팔로잉 탭으로 열면 팔로잉 목록을 부른다`: `initialTab="followings"` → `getFollowList`가 `'followings'`로 불림.
  - `탭을 누르면 그 탭 목록을 부른다`: `2 친구`를 누르면 `'friends'`로 불림.
  - `팔로워 X → 확인하면 removeFollower(userId)`: 확인 창 제목 `민지님을 팔로워에서 삭제할까요?`, 버튼 `['취소', '팔로워 삭제']`; destructive onPress 호출 뒤 `removeFollower`가 7로 불리고 줄이 사라진다.
  - `팔로잉 X → 확인하면 unfollow(userId)`: 제목 `민지님 팔로우를 취소할까요?`.
  - `지우기 실패하면 토스트`: `removeFollower` reject(ApiError code `G001`) → `요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.` 보임.
  - `뒤로 가기를 누르면 onBack`.
- [ ] **Step 2:** `npx jest src/features/follows/follows-screen.test.tsx` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** 같은 명령 → PASS.
- [ ] **Step 5:** 커밋 `팔로워·팔로잉·친구 목록 화면`.

### Task 5: 라우트와 프로필 연결

**Files:**

- Create: `src/app/follows.tsx` — `useLocalSearchParams<{ tab?: string }>()` → `<FollowsScreen initialTab={toFollowTab(tab)} onBack={() => router.back()} />`
- Modify: `src/app/_layout.tsx` — 로그인 안쪽에 `<Stack.Screen name="follows" options={{ fullScreenGestureEnabled: false }} />`, 주석: 탭을 옆으로 넘기므로 화면 전체 뒤로 가기를 끄고 가장자리 뒤로 가기만 남긴다
- Modify: `src/features/profile/components/profile-header.tsx` — prop `onStatPress: (stat: 'followers' | 'followings' | 'friends') => void` 추가. 팔로워·팔로잉·친구 칸은 `Pressable`(`accessibilityRole="button"`), 운동기록 칸은 그대로 `View`
- Modify: `src/features/profile/profile-screen.tsx` — `onStatPress={(tab) => router.push({ pathname: '/follows', params: { tab } })}`
- Test: `src/features/profile/profile-screen.test.tsx`

- [ ] **Step 1: 실패하는 테스트** `팔로워, 팔로잉, 친구 숫자를 누르면 그 탭으로 목록을 연다`: 각각 `router.push`가 `{ pathname: '/follows', params: { tab: 'followers' | 'followings' | 'friends' } }`. `운동기록 숫자는 버튼이 아니다`.
- [ ] **Step 2:** `npx jest src/features/profile` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npx jest src/features/profile` → PASS, `npm run typecheck` 통과(typedRoutes가 `/follows`를 안다).
- [ ] **Step 5:** 커밋 `프로필 숫자를 누르면 팔로우 목록을 엶`.

### Task 6: 확인

- [ ] `npm run typecheck && npm run lint && npm run format:check && npm test` 모두 통과.
- [ ] `npm run dev:sim`으로 내 시뮬레이터(`tooplay-eloquent-rhodes-b1173d`)에 띄우고 프로필 → 팔로워/팔로잉/친구 숫자를 눌러 각 탭 스크린샷. 확인: 시안과 배치(머리, 탭 밑줄, 검색창, 줄), 옆으로 밀어 탭 이동과 밑줄 따라오기, 화면 가운데에서 밀어도 뒤로 가지 않음, 검색, 팔로잉 X → 확인 → 줄 사라짐과 숫자 감소. 팔로워 X는 백엔드 배포 전이라 에러 토스트가 정상.
- [ ] 스크린샷은 `xcrun simctl io tooplay-eloquent-rhodes-b1173d screenshot <파일>.png`로 남겨 PR에 쓴다.
