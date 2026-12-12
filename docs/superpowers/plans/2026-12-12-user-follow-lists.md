# 남의 팔로우 목록, 목록에서 프로필 열기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 남의 프로필 숫자로 그 사람의 팔로워·팔로잉·친구 목록을 열고, 어느 목록이든 줄을 눌러 그 사람의 프로필을 연다.

**Architecture:** 기존 `FollowsScreen`에 `userId?`(없으면 나)를 더한다. API·쿼리 키에 "누구의 목록"을 넣는다. 남의 머리 API는 `shared/api/user.ts`로 올려 목록과 프로필이 함께 쓴다. 남의 목록 라우트는 `app/user/[userId]/follows.tsx`다.

**Tech Stack:** Expo SDK 58, expo-router, TanStack Query v5, RNTL v14, i18next

**Spec:** `docs/superpowers/specs/2026-12-12-user-follow-lists-design.md`

## Global Constraints

- 의존은 `app → features → shared`만 허용한다. `features/follows`는 `features/profile`을 import하지 않는다.
- 문구는 ko, ja 둘 다 추가한다. 색은 `useTheme()`만 쓴다.
- 커서는 해석하지 않고 그대로 넘긴다(내 목록은 number, 남의 목록은 string).
- 끝에 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`를 통과시킨다.

## Review Focus

- 남의 목록에서 나를 누름 → 내 프로필(`openProfile`이 처리, 라우트가 isMe로 고름)
- 남의 목록과 내 목록이 같은 검색어여도 캐시가 섞이지 않음(키에 owner)
- 내 목록에서 X로 지울 때 낙관적 제거가 남의 목록 캐시를 건드리지 않음
- 볼 수 없는 계정: 숫자가 버튼이 아님. 403 MEMBER_005는 문구로 보임
- `/user/[userId]` 경로가 옮긴 뒤에도 그대로 열림(openProfile 테스트)

---

### Task 1: shared/api/user.ts로 남의 머리 올리기

**Files:** Create `src/shared/api/user.ts`, `src/shared/api/user.test.ts`. Modify `src/features/profile/{api,types,queries}.ts`.

**Interfaces:**

- Produces: `getUserProfile(userId: number): Promise<UserProfile>`; types `UserProfile`, `RelationshipStatus`, `ProfileScope`; `userKeys.profile(userId) => ['user', userId]`.
- `profileKeys.user(id)`가 `userKeys.profile(id)`와 같고, `userGrid`는 그 아래(`['user', id, 'grid']`)다.

- [ ] Test: `getUserProfile(7)`이 `api.get('/api/v1/users/7')`를 부른다. 실패를 확인한 뒤 구현한다.
- [ ] profile의 api.ts/types.ts는 shared를 다시 내보낸다. 기존 profile 테스트는 고치지 않고 통과해야 한다.
- [ ] Commit

### Task 2: 남의 목록 API와 쿼리

**Files:** Modify `src/features/follows/{types,api,queries}.ts` + tests.

**Interfaces:**

- `FollowOwner = 'me' | number`
- `FollowCursor = number | string`
- `FollowPage.nextCursor: FollowCursor | null`
- `getFollowList(owner, tab, { keyword, cursor })`
  - `'me'` → `/api/v1/users/me/${tab}`(목록 `data[tab]`)
  - 숫자 → `/api/v1/users/${owner}/${tab}`(목록 `data.members`)
- `followKeys.tab(owner, tab)`, `followKeys.list(owner, tab, keyword)`
- `useFollowList(owner, tab, keyword)`
- `useRemoveFollow`는 `followKeys.tab('me', tab)`만 건드린다.
- `useFollowOwner(owner)`는 `UseQueryResult<MyProfile>`를 돌려준다.
  - `'me'`면 `meKeys.me()`와 `getMyProfile`.
  - 숫자면 `userKeys.profile(id)`와 `getUserProfile`.

- [ ] Tests:
  - 남의 목록의 경로와 `members` 매핑, 문자열 커서 전달
  - `useFollowList(7, …)`가 owner 7로 부르고 `nextCursor` 'abc'를 다음 페이지에 넘김
  - 내 목록 X가 남의 목록 캐시를 건드리지 않음
- [ ] Commit

### Task 3: 화면을 내·남 공용으로, 줄 누르기

**Files:** Modify `follows-screen.tsx`, `components/follow-list-page.tsx`, `components/follow-row.tsx` + tests. Add `MEMBER_005` to `errors.json` ko/ja.

**Interfaces:**

- `FollowsScreen({ owner?: FollowOwner = 'me', initialTab, onBack })`
- `FollowListPage({ owner, tab, width, onRemovePress?, onUserPress })`
- `FollowRow({ user, removeLabel?, onRemovePress?, onPress })`
  - 사진과 글자 부분이 `Pressable`(`accessibilityRole="button"`, 이름은 닉네임)이다.
- 줄을 누르면 `Keyboard.dismiss()` 뒤 `openProfile(user.userId)`를 부른다.

- [ ] Tests:
  - 남의 목록: 제목이 그 사람 닉네임, 숫자가 그 사람 것, X 없음, `getFollowList(7, …)`
  - 줄 누름 → `openProfile(7)`
  - 403 MEMBER_005 → "볼 수 없는 계정이에요"
- [ ] Commit

### Task 4: 라우트와 남의 프로필 숫자

**Files:**

- Move `src/app/user/[userId].tsx` → `src/app/user/[userId]/index.tsx`
- Create `src/app/user/[userId]/follows.tsx`
- Modify `src/app/_layout.tsx`, `src/features/profile/user-profile-screen.tsx` + test

**Interfaces:**

- 남의 프로필 `onStatPress`는 볼 수 있을 때만 넘긴다.
- 숫자를 누르면 `router.push({ pathname: '/user/[userId]/follows', params: { userId, tab } })`를 부른다.
- follows 라우트: id가 내 id면 `owner='me'`, 아니면 `owner=id`, 잘못된 id면 ErrorView.

- [ ] Tests:
  - 남의 프로필 숫자 누름 → 그 경로로 push
  - 비공개면 숫자가 버튼이 아님
- [ ] Commit

### Task 5: 확인

- [ ] typecheck, lint, format:check, test를 통과시킨다.
- [ ] 시뮬레이터: 남의 프로필 → 숫자 → 목록 → 줄 → 프로필. 내 목록 줄 → 프로필.
