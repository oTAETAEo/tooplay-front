# 검색 탭(둘러보기, 최근 검색, 검색 결과, 이어 보기) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 검색 탭에 공개 쇽 격자(최신순), 서버에 저장되는 최근 검색, 계정·쇽 검색 결과, 격자 순서대로 이어 보는 꽉 찬 쇽 화면을 만든다.

**Architecture:** 격자 목록 API(둘러보기, 쇽 검색)와 쿼리 키·무한 목록 훅은 `shared/api/shok-tiles.ts`에 두어 `features/search`(격자)와 `features/shok`(이어 보기)가 같은 캐시를 읽는다. 이어 보기의 글 내용은 글마다 `GET /api/v1/post/shok/{postId}`로 받아 기존 `ShokItem`으로 그린다. 검색 탭 화면은 한 화면 안에서 둘러보기 → 최근 검색 → 계정 결과 → 쇽 결과로 상태를 바꾼다.

**Tech Stack:** Expo SDK 58, expo-router, TanStack Query v5, expo-image, expo-video, RNTL v14, i18next

**Spec:** `docs/superpowers/specs/2026-12-12-search-tab-design.md`

## Global Constraints

- 의존은 `app → features → shared`만. `features/search`와 `features/shok`은 서로 import하지 않는다. 이어 보기를 여는 길은 `shared/lib/shok-routes.ts`.
- 색은 `useTheme()`의 `colors`만, 글자는 `typography`, 간격은 `spacing`/`layout`. 새 값은 토큰에 추가한다.
- 문구는 `t('search.…')`, ko와 ja 둘 다. 새 파일 `search.json`은 `resources.ts`에 둘 다 등록.
- 아이콘은 Material Symbols(Outlined) 경로를 `icon.tsx`에 추가(`bookmark`, `history`, `visibility`). PNG 금지.
- 서버 데이터는 TanStack Query, 커서 목록은 `useInfiniteQuery`, 쿼리 키는 각 `queries.ts`(shared는 `shok-tiles.ts`) 안에서만. 커서는 해석하지 않고 그대로 넘긴다.
- 테스트: RNTL v14, `render`/`userEvent`는 `await`. 쿼리 클라이언트는 `retry: false, gcTime: Infinity`, `afterEach`에서 `clear()`.
- 새 API(`/post/shok/explore`, `/search/recent`)는 아직 서버에 없다. 테스트는 가짜 응답으로 한다.
- 끝에 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`를 통과시킨다.

## Review Focus

- 공백이나 `#`만 있는 검색어로 키보드 검색 → 쇽 검색도 최근 검색 저장도 부르지 않고 계정 결과 상태에 머문다(Task 2 `isSearchableKeyword`, Task 6 테스트).
- 이어 보기의 처음 글이 캐시 목록에 없음(앱 재시작, 목록 새로고침) → 첫 페이지를 받은 뒤 찾고, 없으면 그 글 하나만 보인다(Task 9 테스트).
- 최근 검색 X 삭제 실패 → 지운 줄이 원래 자리로 돌아오고 토스트(Task 4 테스트).
- 취소를 누른 뒤 늦게 도착한 계정 결과가 둘러보기 위에 나타나지 않는다(계정 쿼리는 계정 결과 상태일 때만 `enabled`, Task 6 테스트).
- 칸을 빠르게 두 번 누름 → 이어 보기가 한 장만 쌓인다(Task 2 `useOpenShokViewer` 잠금, `OPEN_POST_LOCK_MS` 재사용).

---

### Task 1: 공용 준비(숫자 축약, 디바운스 이동, 아이콘, 문구 파일)

**Files:** Modify `src/shared/lib/number-format.ts`(+test), `src/shared/ui/icon.tsx`, `src/shared/i18n/resources.ts`, `src/features/follows/components/follow-list-page.tsx`. Move `src/features/follows/use-debounced-value{,.test}.ts` → `src/shared/lib/`. Create `src/shared/i18n/locales/{ko,ja}/search.json`.

**Interfaces:**

- Produces: `formatCompactCount(n: number, language: Language): string`, `useDebouncedValue`, `SEARCH_DEBOUNCE_MS` (`@/shared/lib/use-debounced-value`), 아이콘 이름 `bookmark`, `history`, `visibility`, 문구 키(아래).

- [ ] Test `formatCompactCount`: ko — `8312 → '8,312'`, `10000 → '1만'`, `338000 → '33.8만'`, `4050000 → '405만'`, `10220000 → '1,022만'`, `33890 → '3.3만'`(소수 한 자리 **버림**), `120000000 → '1.2억'`; ja — `4050000 → '405万'`, `120000000 → '1.2億'`. 실패 확인 후 구현.
- [ ] `git mv`로 디바운스 훅과 테스트를 옮기고 follows import를 고친다. follows 테스트가 그대로 통과.
- [ ] 아이콘 세 개 추가(Material Symbols Outlined, weight 400, 24px viewBox `0 -960 960 960`, 기존 항목과 같은 형식).
- [ ] `search.json`(ko / ja): `search: 검색 / 検索`, `bookmark: 저장됨 / 保存済み`, `recentTitle: 최근 검색 / 最近の検索`, `seeAll: 모두 보기 / すべて見る`, `clearAll: 모두 지우기 / すべて削除`, `clearAllConfirm: 최근 검색을 모두 지울까요? / 最近の検索をすべて削除しますか?`, `removeRecent: 검색 기록 지우기 / 検索履歴を削除`, `recentEmpty: 최근 검색 내역이 없어요 / 最近の検索はありません`, `noResults: 검색 결과가 없어요 / 検索結果はありません`, `exploreEmpty: 아직 볼 쇽이 없어요 / まだショクがありません`, `relation.FOLLOWING: 팔로잉 / フォロー中`, `relation.FRIEND: 친구 / 友達`, `views: 조회수 {{count}} / 再生回数 {{count}}`, `openShok: 쇽 보기 / ショクを見る`. `resources.ts`에 ko, ja 등록. `resources.test.ts` 통과.
- [ ] Commit `검색 탭 준비: 숫자 축약, 디바운스 훅을 shared로, 아이콘과 문구`

### Task 2: 격자 목록 API와 이어 보기 경로(shared)

**Files:** Create `src/shared/api/shok-tiles.ts`(+`.test.tsx`), `src/shared/lib/shok-routes.ts`(+test).

**Interfaces:**

- Produces (`@/shared/api/shok-tiles`):
  - `type ShokTileMedia = { mediaId: number; type: 'PHOTO' | 'VIDEO'; previewUrl: string | null; videoUrl: string | null }`
  - `type ShokTile = { postId: number; previewMedia: ShokTileMedia | null; viewCount: number | null }` (쇽 검색은 서버가 `viewCount`를 더할 때까지 없을 수 있어 null 허용)
  - `type ShokTilePage = { posts: ShokTile[]; nextCursor: string | null; hasNext: boolean }`
  - `type ShokTileSource = { keyword?: string }` — keyword가 없으면 둘러보기
  - `SHOK_TILE_PAGE_SIZE = 30`
  - `getShokExplore(cursor?: string)` → `GET /api/v1/post/shok/explore?cursor&size`
  - `searchShoks(keyword: string, cursor?: string)` → `GET /api/v1/post/shok/search?keyword&cursor&size`
  - `isSearchableKeyword(keyword: string): boolean` — 공백과 `#`을 뺀 글자가 1자 이상
  - `shokTileKeys = { all: ['shokTiles'], explore: () => ['shokTiles','explore'], search: (keyword) => ['shokTiles','search',keyword] }`, `shokTileKeysFor(source)`
  - `useShokTiles(source: ShokTileSource, options?: { enabled?: boolean })` — `useInfiniteQuery`, `initialPageParam: undefined as string | undefined`, `getNextPageParam: last => last.hasNext ? last.nextCursor ?? undefined : undefined`, `staleTime: Infinity`(새로고침은 화면이 `refetch`로만)
- Produces (`@/shared/lib/shok-routes`):
  - `useOpenShokViewer(): (target: { postId: number; keyword?: string }) => void` — `router.push({ pathname: '/shok/[postId]', params: { postId, keyword } })`, keyword 없으면 params에서 뺀다. `OPEN_POST_LOCK_MS`(post-routes) 동안 다시 열지 않는다.
  - `parseShokViewerParams(params: { postId?: string; keyword?: string }): { postId: number; keyword?: string } | null`

- [ ] Tests: `getShokExplore('abc')`가 `api.get('/api/v1/post/shok/explore', { params: { cursor: 'abc', size: 30 } })`; `searchShoks(' run ')`가 `keyword: 'run'`; `isSearchableKeyword('  # ')`는 false, `'#run'`은 true; `useShokTiles({})`가 두 페이지째에 첫 페이지의 `nextCursor`를 넘기고 `hasNext:false`면 멈춤; 열기 잠금(연타 시 `router.push` 1회); `parseShokViewerParams({ postId: 'x' })`는 null.
- [ ] 구현 후 통과 확인. Commit `격자 목록 API와 이어 보기 경로를 shared에 추가`

### Task 3: 단건 쇽 API와 단건 캐시(features/shok)

**Files:** Modify `src/features/shok/{api,queries,types}.ts`(+tests). Create `src/features/shok/use-shok-visible.ts`(쇽 화면에서 `useShokVisible`과 상태 표시줄 효과를 옮김), Modify `src/features/shok/shok-screen.tsx`.

**Interfaces:**

- Produces:
  - `getShokPost(postId: number): Promise<ShokPost>` → `GET /api/v1/post/shok/{postId}`
  - `recordShokView(postId: number): Promise<void>` → `POST /api/v1/post/{postId}/view`
  - `shokKeys.post(postId) => ['shok','post',postId]`
  - `useShokPost(postId: number, options?: { enabled?: boolean })`
  - `useToggleShokLike`, `useToggleFollow`, `adjustShokCommentCount`가 쇽 탭 목록과 **모든 단건 캐시**(`queryClient.setQueriesData({ queryKey: ['shok','post'] })`)를 함께 고친다. 실패 시 되돌리기도 둘 다.
  - `useShokVisible(): boolean`, `useLightStatusBar(visible: boolean)` (`use-shok-visible.ts`)

- [ ] Tests(`queries.test.tsx`에 추가): 단건 캐시 두 글(작성자 7)이 있을 때 `useToggleFollow({userId:7,following:true})` → 둘 다 `isFollowing:true`, 실패하면 둘 다 false; `useToggleShokLike` → 단건 `likeCount+1`; `adjustShokCommentCount(qc, id, 1)` → 단건 `commentCount+1`. 실패 확인 후 구현.
- [ ] `ShokScreen` 기존 테스트가 고치지 않고 통과.
- [ ] Commit `쇽 단건 조회와 단건 캐시 갱신, 재생 판단 훅 분리`

### Task 4: 사람 검색과 최근 검색 API·쿼리(features/search)

**Files:** Create `src/features/search/{api,types,queries}.ts`(+`api.test.ts`, `queries.test.tsx`).

**Interfaces:**

- Produces (`types.ts`):
  - `type FollowStatus = 'NONE' | 'FOLLOWING' | 'FRIEND'`
  - `type SearchUser = { userId: number; nickName: string; profileImage: string | null; statusMsg: string | null; followStatus: FollowStatus }`
  - `type UserSearchPage = { users: SearchUser[]; nextCursor: number | null; hasNext: boolean }`
  - `type RecentSearch = { recentId: number; searchedAt: string } & ({ type: 'USER'; user: SearchUser } | { type: 'KEYWORD'; keyword: string })`
  - `type RecentSearchPage = { items: RecentSearch[]; nextCursor: string | null; hasNext: boolean }`
  - `type NewRecentSearch = { type: 'USER'; userId: number } | { type: 'KEYWORD'; keyword: string }`
- Produces (`api.ts`): `searchUsers(keyword, cursor?: number)` → `GET /api/v1/users/search` (`size: 20`); `getRecentSearches(cursor?: string, size = 10)` → `GET /api/v1/search/recent`; `addRecentSearch(body: NewRecentSearch)` → `POST /api/v1/search/recent`; `deleteRecentSearch(recentId)` → `DELETE /api/v1/search/recent/{recentId}`; `clearRecentSearches()` → `DELETE /api/v1/search/recent`.
- Produces (`queries.ts`):
  - `searchKeys = { all: ['search'], users: (kw) => ['search','users',kw], recent: (scope: 'preview' | 'all') => ['search','recent',scope] }`
  - `useUserSearch(keyword: string, enabled: boolean)` — 무한 목록, `enabled: enabled && keyword !== ''`
  - `useRecentSearchPreview()` — 첫 10개만(`useQuery`)
  - `useAllRecentSearches()` — 무한 목록(size 20)
  - `useAddRecentSearch()` — 성공하면 `['search','recent']` 무효화. 실패는 조용히 무시(검색 자체를 막지 않는다)
  - `useDeleteRecentSearch({ onError })` — 두 캐시에서 낙관적으로 빼고, 실패하면 되돌린다
  - `useClearRecentSearches({ onError })` — 성공하면 두 캐시를 비운다

- [ ] Tests: 각 API의 경로·파라미터; `useUserSearch('', true)`는 부르지 않음; 삭제 낙관적 제거 후 실패 시 같은 자리로 복원; 모두 지우기 성공 시 preview가 빈 목록.
- [ ] 구현 후 통과. Commit `사람 검색과 최근 검색 API, 쿼리 추가`

### Task 5: 검색 화면 조각(components)

**Files:** Create `src/features/search/components/{search-bar,shok-tile,shok-tile-grid,person-row,keyword-row}.tsx`(+`shok-tile-grid.test.tsx`, `person-row.test.tsx`).

**Interfaces:**

- `SearchBar({ value, onChangeText, focused, onFocus, onCancel, onSubmit, onBookmarkPress, inputRef })` — 둥근 칸(`radius.full`, `colors.secondaryButton`, 높이는 follows 검색창과 같은 값을 상수로), 돋보기 + 입력(`returnKeyType="search"`, placeholder `search.search`). `focused`면 오른쪽에 "취소"(`common.cancel`) 글자 버튼, 아니면 북마크 아이콘(`accessibilityLabel: search.bookmark`).
- `ShokTile({ tile, width, onPress })` — 높이 `width * 4/3`, `previewUrl`을 `expo-image`로 꽉 채움(없으면 `surfaceSubtle`). `VIDEO`이고 `viewCount != null`이면 왼쪽 아래에 `visibility` 아이콘 + `formatCompactCount`(흰 글자, `iconShadow`). testID `shok-tile-<postId>`, `accessibilityLabel: search.openShok`.
- `ShokTileGrid({ tiles, onPressTile, onEndReached, refreshing?, onRefresh?, ListEmptyComponent, footerLoading })` — `FlatList` `numColumns={3}`, 칸 너비 `(화면폭 - 2) / 3`, 칸 사이 1pt(`TILE_GAP = 1`, 시안 칸 306×411px 근거 주석), `keyboardDismissMode="on-drag"`.
- `PersonRow({ user, onPress, onRemove? })` — follows `FollowRow`와 같은 치수(사진 48, X 22). 둘째 줄: `statusMsg`와 관계(`search.relation.FOLLOWING|FRIEND`, NONE이면 없음)를 `·`로 잇고, 둘 다 없으면 줄 없음.
- `KeywordRow({ keyword, onPress, onRemove })` — 48 원(`colors.border` 테두리) 안에 `history` 아이콘, 검색어, X.

- [ ] Tests: `PersonRow` — `statusMsg:'최이레', followStatus:'FOLLOWING'` → `'최이레 · 팔로잉'`; `statusMsg:null, followStatus:'NONE'` → 둘째 줄 없음; X를 누르면 `onRemove`만, 줄을 누르면 `onPress`만. `ShokTileGrid` — VIDEO+`viewCount 4050000`이면 `405만`, PHOTO면 조회수 없음; 칸 누르면 `onPressTile(postId)`.
- [ ] Commit `검색 화면 조각: 검색창, 쇽 칸 격자, 사람 줄, 검색어 줄`

### Task 6: 검색 탭 화면과 라우트

**Files:** Create `src/features/search/search-screen.tsx`(+test). Modify `src/app/(tabs)/search.tsx`.

**Interfaces:**

- `SearchScreen({ initialKeyword?: string })` — 라우트가 `useLocalSearchParams<{ keyword?: string }>()`를 넘긴다. `initialKeyword`가 바뀌어 들어오면(모두 보기의 `dismissTo`) 검색창에 넣고 쇽 결과 상태로 바꾼 뒤 `router.setParams({ keyword: undefined })`로 비운다.
- 상태 `mode: 'explore' | 'recent' | 'accounts' | 'results'`, `text`, `submitted`. 전환은 spec의 상태도 그대로:
  - 검색창 포커스: 글자가 없으면 `recent`, 있으면 `accounts`. 글자를 모두 지우면 `recent`.
  - 키보드 검색: `isSearchableKeyword(text)`면 `results` + `addRecentSearch({type:'KEYWORD', keyword: trimmed})`, 아니면 그대로.
  - 취소: `text=''`, `Keyboard.dismiss()`, `explore`.
- 데이터: `explore` → `useShokTiles({})`(당겨서 새로고침 = `refetch`), `results` → `useShokTiles({ keyword: submitted })`, `accounts` → `useUserSearch(useDebouncedValue(text.trim(), SEARCH_DEBOUNCE_MS), mode === 'accounts')`, `recent` → `useRecentSearchPreview()`.
- `useFocusEffect`로 화면이 다시 보일 때 `['search','recent']`와 `['search','users']`를 `refetch`(관계 표시 맞추기).
- 칸 누르기: `useOpenShokViewer()({ postId, keyword: mode === 'results' ? submitted : undefined })`.
- 사람 누르기: `Keyboard.dismiss()`, `addRecentSearch({type:'USER', userId})`, `openProfile(userId)`. 최근 검색 검색어 줄: 검색창에 넣고 `results` + 다시 저장. X: `useDeleteRecentSearch`(실패 토스트 `getErrorMessage`). "모두 보기": `router.push('/search/recent')`. 북마크: `toast.show(t('common.comingSoon'))`.
- 로딩/에러/빈 화면: `LoadingView`, `ErrorView`(다시 시도), `EmptyView`(`search.exploreEmpty`, `search.recentEmpty`, `search.noResults`).

- [ ] Tests(`search-screen.test.tsx`, API는 `jest.mock`): 처음엔 격자; 검색창 포커스 → "최근 검색"과 줄; 글자 입력 → 300ms 뒤 `searchUsers` 호출(가짜 타이머), 사람 누르면 `addRecentSearch({type:'USER',userId})`와 `router.push` 프로필; 검색 버튼 → `searchShoks('run')`과 `addRecentSearch({type:'KEYWORD',keyword:'run'})`; `'  #'`로 검색 버튼 → 둘 다 안 부름; 취소 → 격자로 돌아오고 늦게 resolve된 사람 결과가 보이지 않음; 칸 누르면 `router.push({ pathname:'/shok/[postId]', params:{ postId:'5' } })`; `initialKeyword='run'`으로 렌더 → 결과 격자.
- [ ] 라우트가 `SearchScreen`을 렌더(기존 준비 중 화면 제거). Commit `검색 탭 화면: 둘러보기, 최근 검색, 계정 결과, 쇽 결과`

### Task 7: 최근 검색 모두 보기 화면

**Files:** Create `src/features/search/recent-searches-screen.tsx`(+test), `src/app/search/recent.tsx`. Modify `src/app/_layout.tsx`(`<Stack.Screen name="search/recent" options={{ animation: 'slide_from_right' }} />`, 보호 구역 안).

**Interfaces:**

- `RecentSearchesScreen({ onBack })` — 머리: 왼쪽 뒤로(`chevronLeft`), 가운데 "최근 검색", 오른쪽 "모두 지우기"(목록이 비면 숨김). 모두 지우기는 `Alert.alert(search.clearAllConfirm, [취소, 확인])` → `useClearRecentSearches`. 목록 `useAllRecentSearches()` 무한 목록.
- 줄 누르기: USER → `addRecentSearch` + `openProfile`; KEYWORD → `addRecentSearch` + `router.dismissTo({ pathname: '/search', params: { keyword } })`.

- [ ] Tests: 모두 지우기 확인을 누르면 `clearRecentSearches` 호출 후 `search.recentEmpty`; 검색어 줄을 누르면 `router.dismissTo`가 `{ pathname:'/search', params:{ keyword:'run' } }`로 불림.
- [ ] Commit `최근 검색 모두 보기 화면`

### Task 8: 이어 보기 화면(features/shok)과 라우트

**Files:** Create `src/features/shok/shok-viewer-screen.tsx`(+test), `src/features/shok/components/shok-viewer-page.tsx`, `src/app/shok/[postId].tsx`. Modify `src/app/_layout.tsx`(`<Stack.Screen name="shok/[postId]" options={{ animation: 'slide_from_right' }} />`).

**Interfaces:**

- Consumes: `useShokTiles`, `ShokTile`(Task 2), `useShokPost`, `recordShokView`, `useToggleShokLike`, `useToggleFollow`, `useShokVisible`, `useLightStatusBar`(Task 3), `ShokItem`.
- `ShokViewerScreen({ postId, keyword, myUserId, onBack })` — 라우트가 `parseShokViewerParams`로 고른 값과 `useSessionStore` userId를 넘긴다(잘못된 파라미터면 `ErrorView`).
  - 목록 = `useShokTiles({ keyword })`의 칸들(`uniqueById`는 `postId` 기준으로 직접 거른다). 처음 위치 = `postId`의 순서. 캐시에 목록이 없으면 첫 페이지를 받는 동안 `LoadingView`, 받은 뒤에도 없으면 `[{ postId, previewMedia: null, viewCount: null }]` 한 장만.
  - `FlatList` `pagingEnabled`, `getItemLayout`, `initialScrollIndex`, 쇽 화면과 같은 `VIEWABILITY`, `windowSize={3}`, 끝에서 두 장 남으면 `fetchNextPage`.
  - `ShokViewerPage({ tile, active, preload, … })` — `useShokPost(tile.postId, { enabled: preload })`. 받는 중이면 `previewUrl`을 꽉 채운 이미지, 에러면 가운데 `shok.unavailable`, 받으면 `ShokItem`.
  - 지금 글이 바뀔 때 그 글에 `recordShokView`를 한 번(화면 안에서 본 id를 `Set`으로 기억). 실패는 무시.
  - 왼쪽 위 `insets.top + spacing.sm`에 뒤로 버튼(`chevronLeft`, `colors.textInverse`, `iconShadow`, `accessibilityLabel: common.back`).
  - 재생은 `useShokVisible() && index === activeIndex`. 상태 표시줄은 `useLightStatusBar`.

- [ ] Tests(`shok-viewer-screen.test.tsx`): 캐시에 `[1,2,3]` 목록을 넣고 `postId=2`로 열면 처음 보이는 글이 2(`getShokPost(2)` 호출, 1·3은 preload로 호출); 캐시가 비고 첫 페이지에 없는 `postId=9` → 한 장만 그리고 `getShokPost(9)`; `getShokPost` 실패 → `shok.unavailable` 문구; 처음 글에 `recordShokView(2)` 한 번; 뒤로 버튼 → `onBack`.
- [ ] `shok.json`에 `unavailable: 볼 수 없는 쇽이에요 / 表示できないショクです` 추가. Commit `격자 순서대로 이어 보는 쇽 화면`

### Task 9: 확인, 시뮬레이터, 백엔드 프롬프트

**Files:** Create `docs/backend-requests/2026-12-12-search-tab.md`(백엔드에 보낼 프롬프트).

- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` 모두 통과.
- [ ] `npm run dev:sim`으로 내 시뮬레이터(`tooplay-wonderful-babbage-c3a9f1`)에 띄우고 검색 탭, 최근 검색(서버에 없으면 에러 화면), 계정 결과, 쇽 결과 격자, 결과에서 연 이어 보기를 스크린샷으로 찍어 `docs/design/search-*.png`와 비교.
- [ ] 백엔드 프롬프트: spec "새로 요청하는 것" 1~3을 요청서로 쓴다. 엔드포인트, 요청·응답 JSON 예시, 대상 조건, 정렬, 커서 규칙, 에러 코드, 최대 50개·중복 올리기 규칙, 탈퇴·차단 회원 제외, `GET /post/shok/{postId}`는 조회수를 올리지 않는 지금 동작 유지.
- [ ] Commit `검색 탭 백엔드 요청서`
