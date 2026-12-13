# 알림 화면과 운동 완료 시트 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 홈의 알림 버튼으로 여는 인스타그램식 알림 화면과, 새 운동이 저장되면 뜨는 "운동 기록 등록 완료" 시트를 REST(알림 v2)로 만든다.

**Architecture:** 홈 종의 점과 공통 키는 `shared/api/notifications.ts`(홈이 쓰므로 shared), 목록·읽음·삭제와 화면은 `features/notifications`에 둔다. 서버 응답을 화면 모델(종류, 문구 키, 누를 곳)로 바꾸는 일은 순수 함수(`presentation.ts`)로 떼어 테스트한다. 운동 완료 확인은 루트 레이아웃에서 로그인한 동안 도는 `WorkoutDoneWatcher`가 앱이 앞으로 올 때와 홈으로 돌아올 때 한다.

**Tech Stack:** Expo SDK 58, expo-router, TanStack Query v5(`useInfiniteQuery`), i18next(`Trans`), @gorhom/bottom-sheet, react-native-gesture-handler 3.3(밀어서 지우기), expo-image, RNTL v14.

**Spec:** [docs/adr/0014-notifications-rest-without-websocket.md](../../adr/0014-notifications-rest-without-websocket.md). 시안: `TOOPLAY_알림.svg`(종류 표시만), `Bottom Sheet Card.svg`(운동 완료 시트), 사용자가 보낸 인스타그램 알림 캡처(배치).

## Global Constraints

- 백엔드 알림 v2는 요청 중이다. 필드 이름(`items`, `nextCursor`, `hasNext`, `thumbnailUrl`)은 요청서 기준이고, 백엔드 답이 오면 `features/notifications/api.ts`와 `types.ts`만 맞춘다. v1 응답에 맞춰 `shared/api/client`에 예외를 두지 않는다.
- 웹소켓, 폴링, 푸시는 넣지 않는다(ADR-0014).
- 의존 방향 `app → features → shared`. `features/home`은 `features/notifications`를 import하지 않는다(종의 점은 `shared/api/notifications`).
- 화면 문구는 `notifications.json`(ko, ja) 키로, 서버 `messageText`는 `SYSTEM_ALERT`에만 쓴다. 이름과 숫자는 보간 키(`{{name}}`, `{{n}}`)로.
- 색은 `useTheme()`의 용도 이름만. 새 색은 `tokens.ts`의 palette와 light/dark에 함께 추가한다.
- 날짜는 `formatRelativeTime`(shared/lib/date)로. 구역 나누기는 기기 시간대 기준.
- 측정값은 상수로 두고 무엇에서 쟀는지 주석을 단다(시안 360 폭 기준, 인스타그램 캡처는 3배 폭 924px → 360pt).
- 테스트는 대상 옆 `<이름>.test.ts(x)`. TanStack 훅 테스트는 `retry: false`, `gcTime: Infinity`, `afterEach`에서 `clear()`.
- 끝내기 전에 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.

## Review Focus

1. 서버가 모르는 `type`(예: 새로 생긴 종류, `ACTIVITY_DONE`)을 보내도 화면이 깨지지 않고 TOOPLAY 로고와 "새 알림"으로 보인다 → Task 2 `toNotificationView` 테스트.
2. `senderUser`가 null인 `LIKE`/`FOLLOW`(탈퇴한 회원)도 이름 없이 문장이 나오고 누르면 아무 일 없다(프로필로 가지 않는다) → Task 2 테스트.
3. 페이지 사이에 같은 알림이 두 번 와도 목록 key가 겹치지 않는다 → Task 3에서 `uniqueById`(shared/lib/unique) 사용과 화면 테스트.
4. 운동 완료 시트가 한 번 뜬 알림으로 다시 뜨지 않는다. 읽음 요청이 실패해도 같은 세션에서는 다시 띄우지 않는다 → Task 4 감시 테스트.
5. 글 편집, 댓글 시트, 메뉴 시트, 프로필 편집, 이미 뜬 운동 완료 시트 위에서는 시트를 띄우지 않고 나간 뒤 띄운다 → Task 4 `canPresentWorkoutSheet` 테스트.

---

### Task 1: 공통 알림 키, 종의 빨간 점, 알림 화면 길

**Files:**

- Create: `src/shared/api/notifications.ts`, `src/shared/api/notifications.test.ts`
- Create: `src/shared/lib/notification-routes.ts`
- Modify: `src/features/home/components/home-header.tsx`(버튼 `onPress`, 점), `src/features/home/home-screen.test.tsx`
- Modify: `src/shared/i18n/locales/{ko,ja}/home.json`(`notificationsUnread`)

**Interfaces:**

- Produces:
  - `notificationKeys = { all: ['notifications'] as const, hasUnread: () => [...all, 'hasUnread'] as const }`
  - `getHasUnreadNotifications(): Promise<boolean>` — `GET /api/v2/notification/check`, `data.hasUnread`
  - `useHasUnreadNotifications(): UseQueryResult<boolean>`
  - `openNotifications(): void` — `router.push('/notifications')`

- [ ] **Step 1: 실패하는 테스트**
  - `notifications.test.ts`: `getHasUnreadNotifications`가 `api.get('/api/v2/notification/check')`를 부르고 `{hasUnread: true}` → `true`.
  - `home-screen.test.tsx`: `'안 읽은 알림이 있으면 종에 점이 보이고 접근성 이름이 "알림, 새 알림 있음"이다'`, `'알림 버튼을 누르면 알림 화면을 연다'`(`router.push`가 `'/notifications'`로 불림), `'안 읽은 알림이 없으면 점이 없다'`(`testID="notifications-dot"` 없음).
- [ ] **Step 2: 실패 확인** — `npx jest src/shared/api/notifications.test.ts src/features/home/home-screen.test.tsx`
- [ ] **Step 3: 구현** — 점은 종 아이콘 오른쪽 위 지름 8의 `colors.primary` 원(인스타그램 캡처의 빨간 점 비율), 접근성 이름은 `t('home.notificationsUnread')`("알림, 새 알림 있음" / "通知、新しい通知あり"). 헤더 주석 "알림 화면은 아직 없다"를 지운다.
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS
- [ ] **Step 5: 커밋** — `feat: 홈 알림 버튼에 새 알림 점과 알림 화면 열기`

### Task 2: 알림 타입, API, 화면 모델

**Files:**

- Create: `src/features/notifications/types.ts`, `api.ts`, `api.test.ts`, `presentation.ts`, `presentation.test.ts`
- Create: `src/shared/i18n/locales/{ko,ja}/notifications.json`; Modify: `src/shared/i18n/resources.ts`

**Interfaces:**

- Produces (`types.ts`):
  - `NotificationSender = { uid: number; profileImg: string | null; nickName: string }`
  - `AppNotification = { notificationId: number; type: string; messageText: string | null; senderUser: NotificationSender | null; dataUid: number | null; thumbnailUrl: string | null; isRead: boolean; createdAt: string }` (`type`은 모르는 값을 받으려고 string)
  - `NotificationCursor = string | number`, `NotificationPage = { items: AppNotification[]; nextCursor: NotificationCursor | null; hasNext: boolean }`
- Produces (`api.ts`): `NOTIFICATION_PAGE_SIZE = 20`; `getNotifications({ cursor?, type?, unread?, size? }): Promise<NotificationPage>`(`GET /api/v2/notification`, 비어 있는 값은 보내지 않음); `readAllNotifications(): Promise<void>`(`PATCH /api/v2/notification/read-all`); `readNotification(id): Promise<void>`(`PATCH /api/v2/notification/{id}/read`); `deleteNotification(id): Promise<void>`(`DELETE /api/v1/notification/{id}`)
- Produces (`presentation.ts`):
  - `NotificationKind = 'like' | 'comment' | 'follow' | 'followerActivity' | 'postPublished' | 'myActivity' | 'system'`
  - `NotificationTarget = { screen: 'post'; postId: number } | { screen: 'comments'; postId: number } | { screen: 'profile'; userId: number } | null`
  - `NotificationView = { kind: NotificationKind; messageKey: string; name: string | null; serverMessage: string | null; avatarUri: string | null; target: NotificationTarget; thumbnailUri: string | null }`
  - `toNotificationView(item: AppNotification): NotificationView`
  - `NotificationSectionKey = 'today' | 'thisWeek' | 'thisMonth' | 'earlier'`; `groupNotifications(items: AppNotification[], now: Date): { key: NotificationSectionKey; data: AppNotification[] }[]` — 기기 시간대 기준 오늘 0시 이후 today, 7일 안 thisWeek, 30일 안 thisMonth, 나머지 earlier. 빈 구역은 뺀다. 순서는 받은 순서 유지.

종류 표(ADR-0014 결정 4): `LIKE→like/post`, `COMMENT→comment/comments`, `FOLLOW→follow/profile(senderUser.uid)`, `FOLLOWER_ACTIVITY→followerActivity/post`, `POST_PUBLISHED→postPublished/post`, `MY_ACTIVITY→myActivity/post`, 그 밖(`TERRA_BACKFILL_*`, `SYSTEM_ALERT`, 모르는 값)`→system/null`. `dataUid`가 null이면 post 계열 target은 null. `senderUser`가 null이면 profile target은 null, `name` null.

문구 키(ko 초안, ja도 함께. 이름이 있으면 `{{name}}`을 `<b>`로 감싼다):

- `notifications.title` 알림 / `sections.today` 오늘 / `sections.thisWeek` 이번 주 / `sections.thisMonth` 이번 달 / `sections.earlier` 이전 활동
- `message.like` `<b>{{name}}</b>님이 회원님의 활동에 좋아요를 눌렀어요.`, `message.likeNoName` `회원님의 활동에 새 좋아요가 있어요.`
- `message.comment` `<b>{{name}}</b>님이 회원님의 활동에 댓글을 남겼어요.`, `message.commentNoName`
- `message.follow` `<b>{{name}}</b>님이 회원님을 팔로우하기 시작했어요.`, `message.followNoName`
- `message.followerActivity` `<b>{{name}}</b>님이 운동을 완료했어요. 기록을 확인해 보세요.`, `…NoName`
- `message.postPublished` `<b>{{name}}</b>님이 새 글을 올렸어요.`, `…NoName`
- `message.myActivity` `운동을 완료했어요! 오늘의 기록을 확인해 보세요.`
- `message.backfillStarted` `이전 운동 기록을 불러오고 있어요.`, `message.backfillCompleted` `이전 운동 기록을 모두 불러왔어요.`
- `message.unknown` `새 알림이 있어요.` (`SYSTEM_ALERT`는 `serverMessage`가 있으면 그것, 없으면 unknown)
- `empty` `아직 알림이 없어요`, `delete` 삭제, `workoutDone.title` 운동 기록 등록 완료, `workoutDone.body` `지금 바로 운동 기록을 확인할 수 있어요.\n운동 화면으로 이동할까요?`, `workoutDone.later` 나중에, `workoutDone.view` 기록보기

- [ ] **Step 1: 실패하는 테스트**
  - `api.test.ts`: 목록이 `('/api/v2/notification', { params: { cursor: 'c1', size: 20 } })`로 부르고 `type`/`unread`가 없으면 params에 없다; `getNotifications({ type: 'MY_ACTIVITY', unread: true, size: 20 })` params에 `type`, `unread: true`; read-all·하나 읽음은 `api.patch` 경로; 삭제는 `api.delete('/api/v1/notification/7')`.
  - `presentation.test.ts`: 종류 표의 각 행(kind, target), `'모르는 종류는 system이고 누를 곳이 없다'`, `'senderUser가 없는 FOLLOW는 이름 없는 문구이고 누를 곳이 없다'`, `'SYSTEM_ALERT는 서버 문구를 그대로 쓴다'`, `groupNotifications`가 `now=2026-12-13T15:00:00+09:00`에서 같은 날 09:00→today, 3일 전→thisWeek, 20일 전→thisMonth, 40일 전→earlier, 빈 구역 없음.
- [ ] **Step 2: 실패 확인** — `npx jest src/features/notifications`
- [ ] **Step 3: 구현** — `api.patch`가 클라이언트에 있는지 확인하고 없으면 `api.get/post/delete`와 같은 모양으로 `shared/api/client.ts`에 더한다(테스트 포함). 문구 파일을 `resources.ts`에 ko, ja 둘 다 등록.
- [ ] **Step 4: 통과 확인** — `npx jest src/features/notifications src/shared/i18n`
- [ ] **Step 5: 커밋** — `feat: 알림 v2 API와 알림 화면 모델`

### Task 3: 알림 쿼리와 알림 화면

**Files:**

- Create: `src/features/notifications/queries.ts`, `queries.test.tsx`, `notifications-screen.tsx`, `notifications-screen.test.tsx`, `components/notification-row.tsx`, `components/notification-avatar.tsx`
- Create: `src/app/notifications.tsx`; Modify: `src/app/_layout.tsx`(`<Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />`)
- Modify: `src/shared/theme/tokens.ts`, `src/shared/ui/icon.tsx`

**Interfaces:**

- Consumes: Task 1 `notificationKeys`, Task 2 전부.
- Produces (`queries.ts`): `notificationListKeys = { list: () => [...notificationKeys.all, 'list'] as const, unreadWorkouts: () => [...notificationKeys.all, 'unreadWorkouts'] as const }`; `useNotificationList()`(useInfiniteQuery, hasNext/nextCursor); `useReadAllNotifications()`(성공하면 `notificationKeys.hasUnread()` 무효화, 목록은 무효화하지 않음); `useDeleteNotification({ onError })`(목록 모든 페이지에서 먼저 빼고 실패하면 되돌림, `useRemoveFollow`와 같은 방식)
- Produces (화면): `NotificationsScreen({ myUserId: number | null; onBack: () => void })`
- 토큰(light/dark 같은 값, 프로필 사진 위 작은 원이라 테마와 상관없이 같은 색): `notificationLike #F43F5E`, `notificationFollow #3B82F6`, `notificationActivity #F59E0B`, `notificationComment #6366F1`. 안 읽은 줄 바탕은 기존 `primaryTint`.
- 아이콘(Material Symbols Outlined FILL 1에서 경로 추가): `personAddFill`, `chatFill`. 하트는 `favoriteFill`, 달리기는 `directionsRun`, 내 운동은 `records`.

- [ ] **Step 1: 실패하는 테스트** (`notifications-screen.test.tsx`, `getNotifications`·`readAllNotifications`·`deleteNotification`을 목으로)
  - `'오늘과 이전 활동 구역 머리와 닉네임이 든 문장이 보인다'`
  - `'처음 받은 목록에서 안 읽은 줄만 강조하고 모두 읽음을 한 번 부른다'`(`testID="notification-row-1"`의 `accessibilityState`나 style 대신 `testID="notification-unread-1"` 표시 유무로 확인, `readAllNotifications` 1회)
  - `'좋아요 줄을 누르면 글 상세를 연다'`(router.push `/post/[postId]`), `'댓글 줄은 댓글 시트를 연다'`(`/post/[postId]/comments`, `authorId`는 `myUserId`), `'팔로우 줄은 프로필을 연다'`, `'공지 줄은 눌러도 아무 데도 가지 않는다'`
  - `'같은 알림이 두 페이지에 와도 한 번만 그린다'`
  - `'알림이 없으면 빈 화면 문구'`, `'불러오지 못하면 다시 시도 화면'`
  - `queries.test.tsx`: 삭제가 목록에서 먼저 빠지고 실패하면 되돌아온다; read-all 성공 뒤 hasUnread가 무효화된다.
- [ ] **Step 2: 실패 확인** — `npx jest src/features/notifications`
- [ ] **Step 3: 구현**
  - 머리: 뒤로 가기(chevronLeft 28)와 왼쪽 정렬 제목 `typography.l`, 높이 52(팔로우 목록 머리와 같음).
  - 목록: `SectionList`, 구역 머리 `typography.m` semiBold, 한 줄 = 사진 44(인스타그램 캡처 120px/924px×360), 사진 오른쪽 아래 종류 표시 지름 20(시안 기준, `surface` 테두리 2, 아이콘 12), 문장(`Trans`로 이름 굵게, 뒤에 `formatRelativeTime` 보조 글자, `typography.s`, 줄 수 제한 3), 오른쪽 썸네일 44 정사각(`radius.sm`, `thumbnailUri` 있을 때만). `myActivity`는 사진 대신 `primaryFaint` 원 안에 `records` 아이콘(`accent`), `system`은 `BrandLogo` 또는 앱 아이콘 이미지를 원 안에.
  - 첫 성공 때 `isRead === false`인 id를 state로 한 번만 담고 `readAll.mutate()`. 이후 다시 받아도 강조는 그 state로.
  - 밀어서 지우기: RNGH 3.3의 Swipeable(설치된 버전의 문서를 먼저 확인)로 오른쪽에 `danger` 바탕 "삭제" 버튼. 누르면 `useDeleteNotification`.
  - 당겨서 새로고침, 끝에서 다음 페이지(`FollowListPage`와 같은 방식), 목록 key는 `uniqueById(…, (n) => n.notificationId)`.
  - 라우트 `app/notifications.tsx`가 `useSessionStore`의 `userId`와 `router.back`을 넘긴다.
- [ ] **Step 4: 통과 확인** — `npx jest src/features/notifications src/shared/theme`
- [ ] **Step 5: 커밋** — `feat: 인스타그램식 알림 화면`

### Task 4: 운동 완료 시트와 감시

**Files:**

- Create: `src/features/notifications/workout-done-sheet-screen.tsx`, `workout-done-sheet-screen.test.tsx`, `components/workout-done-watcher.tsx`, `workout-done-watcher.test.tsx`, `workout-done.ts`, `workout-done.test.ts`
- Create: `src/app/workout-done.tsx`; Modify: `src/app/_layout.tsx`(`<Stack.Screen name="workout-done" options={{ presentation: 'transparentModal', animation: 'none' }} />`, `{signedIn && <WorkoutDoneWatcher />}`)

**Interfaces:**

- Consumes: Task 2 `getNotifications`, `readNotification`; Task 3 `notificationListKeys.unreadWorkouts()`; `useAppActive`(shared/lib); `usePathname`(expo-router).
- Produces:
  - `canPresentWorkoutSheet(pathname: string): boolean` — false: `/post/{id}/edit|comments|menu`, `/profile-edit…`, `/workout-done`
  - `useUnreadWorkouts()` — `getNotifications({ type: 'MY_ACTIVITY', unread: true, size: 20 })`, `staleTime: 0`
  - `WorkoutDoneSheetScreen({ onView: () => void; onClose: () => void })` — [나중에] 누르면 시트만 내림, [기록보기] 누르면 `onView()` 뒤 내림. 다 내려가면 `onClose`.
  - 라우트 `app/workout-done.tsx` 파라미터 `postId`. 시트가 내려간 뒤 [기록보기]였으면 `router.back()` 다음 `useOpenPost()(postId)`(메뉴 시트의 `editAfterClose`와 같은 방식).

감시 순서(`WorkoutDoneWatcher`, 화면 없음):

1. 앱이 앞으로 올 때(`useAppActive` false→true)와 `pathname`이 `/`가 될 때 `notificationKeys.all`을 무효화한다(종의 점도 새로 받는다).
2. `useUnreadWorkouts().data.items`가 비지 않았고 `canPresentWorkoutSheet(pathname)`이며 이번 세션에 띄운 적 없는 가장 최근 id면, 받은 모든 id를 세션 Set에 넣고 각각 `readNotification`(실패는 무시), `router.push({ pathname: '/workout-done', params: { postId } })`. 가장 최근 것의 `dataUid`가 null이면 띄우지 않고 읽음만 한다.

- [ ] **Step 1: 실패하는 테스트**
  - `workout-done.test.ts`: `/`, `/notifications`, `/post/3` → true; `/post/3/edit`, `/post/3/comments`, `/post/3/menu`, `/profile-edit`, `/profile-edit/scope`, `/workout-done` → false.
  - `workout-done-watcher.test.tsx`: `'안 읽은 운동이 있으면 가장 최근 글로 시트를 열고 받은 알림을 모두 읽음으로 바꾼다'`, `'편집 화면에서는 열지 않다가 나오면 연다'`, `'읽음 요청이 실패해도 같은 알림으로 다시 열지 않는다'`, `'앱이 앞으로 돌아오면 다시 확인한다'`.
  - `workout-done-sheet-screen.test.tsx`: 제목·본문·두 버튼이 보이고 [기록보기]는 `onView`를 부른다.
- [ ] **Step 2: 실패 확인** — `npx jest src/features/notifications`
- [ ] **Step 3: 구현** — 시트는 `PostMenuSheetScreen` 구조(gorhom `enableDynamicSizing`, 뒤 어둡게, `colors.background` 대신 시안처럼 `surfaceElevated` 면). 시안(436×317 중 시트 360 폭) 수치: 손잡이 아래 제목까지 약 30, 제목 `typography.l` 가운데, 본문 `typography.s` 가운데 두 줄, 버튼 줄 위 여백 약 30, 버튼 높이 50·`radius.md`·간격 12·좌우 여백 24, 버튼 아래 `10 + insets.bottom`. [나중에] `primaryFaint` 바탕 `primary` 글자, [기록보기] `accent` 바탕 `onPrimary` 글자.
- [ ] **Step 4: 통과 확인** — `npx jest src/features/notifications`
- [ ] **Step 5: 커밋** — `feat: 새 운동이 저장되면 운동 기록 등록 완료 시트`

### Task 5: 전체 확인과 화면 사진

- [ ] **Step 1:** `npm run typecheck && npm run lint && npm run format:check && npm test` 모두 통과.
- [ ] **Step 2:** 백엔드 v2가 개발 서버에 없으면 `features/notifications/api.ts`와 `shared/api/notifications.ts`에 가짜 응답을 **커밋하지 않고** 잠시 넣어 `npm run dev:sim`으로 띄운다(`HOLD_MS`처럼 찍고 반드시 되돌린다). 알림 화면(라이트, 다크), 운동 완료 시트(라이트, 다크), 홈 종 점을 `xcrun simctl io tooplay-<worktree> screenshot`으로 찍어 시안·인스타그램 캡처와 비교한다.
- [ ] **Step 3:** 되돌린 뒤 `git status`가 깨끗한지 확인하고, 사진은 PR 본문용으로 사용자에게 보낸다.
