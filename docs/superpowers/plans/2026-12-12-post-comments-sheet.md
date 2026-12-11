# 피드 댓글 시트 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 피드의 댓글 버튼으로 여는 댓글 바텀시트(목록, 작성, 삭제, 신고, 이모지 빠른 입력)를 만들고 백엔드에 연결한다.

**Architecture:** 새 기능 폴더 `features/comments/`가 API, TanStack Query 훅, 화면을 갖는다. 경로 `app/post/[postId]/comments.tsx`가 `formSheet`로 띄우고, 홈 피드 캐시의 댓글 수 갱신은 라우트 파일이 홈의 `adjustCommentCount`를 콜백으로 넘겨 이어 준다(기능끼리 import 금지). 삭제 메뉴용 내 회원 id는 `token-store.ts`가 secure store에 둔다.

**Tech Stack:** Expo SDK 58, Expo Router(formSheet), TanStack Query v5, i18next, React Native Testing Library v14, jest

**Spec:** `docs/superpowers/specs/2026-12-12-post-comments-sheet-design.md`

## Global Constraints

- 브랜치 `feat/post-comments`. 끝나면 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` 통과
- 색 값 직접 금지(`useTheme()`의 `colors`), 문구 직접 금지(`t('comments.…')`, ko와 ja 둘 다), 폰트 굵기는 `fontFamily`
- 서버 데이터는 TanStack Query, 쿼리 키는 각 기능의 `queries.ts`에서만. 커서는 받은 `nextCursor`를 그대로 넘긴다
- 기능끼리 import 금지. `shared/`는 `features/`를 import하지 않는다
- 날짜는 `shared/lib/date.ts`의 `formatRelativeTime`
- 댓글 내용: 공백만은 안 되고 최대 500자. 목록 size 20
- 에러 표시는 `getErrorMessage(error)`, 새 코드 `COMMENT_001`, `COMMENT_013`, `COMMENT_014`는 `errors.json`(ko, ja)
- 시트: `presentation: 'formSheet'`, `sheetAllowedDetents: [0.7, 1]`, `sheetGrabberVisible: true`, `sheetCornerRadius: radius.lg`
- 이모지 줄(순서대로): ❤️ 🙌 🔥 👏 😢 😍 😮 😂

## Review Focus

1. 공백만 입력: "게시"가 눌리지 않는다(백엔드 `@NotBlank`) — Task 4 `CommentInput` 테스트
2. 500자 넘게 붙여넣기: 입력창이 500자에서 자른다 — Task 4 `CommentInput` 테스트(`maxLength` 500)
3. 탈퇴한 작성자(`author: null`): "알 수 없음"과 기본 사진, 앱이 죽지 않는다 — Task 4 `CommentItem` 테스트
4. "게시" 두 번 빠르게: 요청은 한 번만 — Task 5 화면 테스트(보내는 동안 비활성)
5. 삭제 실패: 댓글이 목록에 돌아오고 토스트, 피드 댓글 수는 그대로 — Task 1 `useDeleteComment` 테스트

---

### Task 1: 댓글 API와 Query 훅

**Files:**

- Create: `src/features/comments/types.ts`, `src/features/comments/api.ts`, `src/features/comments/queries.ts`, `src/features/comments/permissions.ts`
- Test: `src/features/comments/queries.test.tsx`, `src/features/comments/permissions.test.ts`

**Interfaces:**

- Produces:
  - `type CommentAuthor = { id: number; nickname: string | null; profileImageUrl: string | null }`
  - `type PostComment = { id: number; content: string; createdAt: string; author: CommentAuthor | null }`
  - `type CommentPage = { comments: PostComment[]; nextCursor: string | null; hasNext: boolean }`
  - `COMMENT_PAGE_SIZE = 20`, `COMMENT_MAX_LENGTH = 500`
  - `getComments(postId: number, cursor: string | null, size = COMMENT_PAGE_SIZE): Promise<CommentPage>` → `GET /api/v1/post/{postId}/comment`, `cursor`가 null이면 파라미터에서 뺀다
  - `createComment(postId: number, content: string): Promise<{ commentId: number }>` → `POST .../comment` `{ content }`
  - `deleteComment(postId: number, commentId: number): Promise<void>` → `DELETE .../comment/{commentId}`
  - `reportComment(postId: number, commentId: number): Promise<void>` → `POST .../comment/{commentId}/report` 본문 없음
  - `commentKeys = { all: ['comments'], list: (postId: number) => ['comments', 'list', postId] }`
  - `useComments(postId: number)` — `useInfiniteQuery`, `initialPageParam: null as string | null`, `getNextPageParam: (last) => (last.hasNext ? last.nextCursor : undefined)`
  - `useCreateComment(postId: number, { onSuccess }: { onSuccess?: () => void })` — 성공하면 `commentKeys.list(postId)`를 `resetQueries`(첫 페이지부터 다시)하고 `onSuccess` 호출
  - `useDeleteComment(postId: number, { onSuccess, onError }: { onSuccess?: () => void; onError?: (error: unknown) => void })` — `mutationFn: (commentId: number)`. 낙관적으로 캐시에서 빼고, 실패하면 이전 캐시로 되돌린다
  - `useReportComment(postId: number)` — `mutationFn: (commentId: number)`
  - `canDeleteComment(comment: PostComment, { myUserId, postAuthorId }: { myUserId: number | null; postAuthorId: number | null }): boolean` — `myUserId`가 null이면 true(모르면 보여 주고 서버에 맡긴다), 아니면 댓글 작성자나 글 작성자가 나면 true

- [ ] **Step 1: 실패하는 테스트 쓰기**

`permissions.test.ts`:

```ts
test('내 댓글이면 지울 수 있다', () => {
  expect(canDeleteComment(comment({ authorId: 7 }), { myUserId: 7, postAuthorId: 1 })).toBe(true);
});
test('내 글에 달린 남의 댓글도 지울 수 있다', () => {
  expect(canDeleteComment(comment({ authorId: 3 }), { myUserId: 1, postAuthorId: 1 })).toBe(true);
});
test('남의 글의 남의 댓글은 지울 수 없다', () => {
  expect(canDeleteComment(comment({ authorId: 3 }), { myUserId: 7, postAuthorId: 1 })).toBe(false);
});
test('작성자가 없는(탈퇴) 댓글은 글 작성자만 지울 수 있다', () => {
  expect(canDeleteComment(comment({ authorId: null }), { myUserId: 7, postAuthorId: 1 })).toBe(
    false,
  );
  expect(canDeleteComment(comment({ authorId: null }), { myUserId: 1, postAuthorId: 1 })).toBe(
    true,
  );
});
test('내 id를 모르면 지울 수 있다고 보고 서버에 맡긴다', () => {
  expect(canDeleteComment(comment({ authorId: 3 }), { myUserId: null, postAuthorId: 1 })).toBe(
    true,
  );
});
```

`queries.test.tsx`(`./api`를 `jest.mock`, 클라이언트는 `retry: false`, `gcTime: Infinity`, `afterEach`에서 `clear()`; 홈 `queries.test.tsx`와 같은 틀):

- `useComments`: 첫 호출 `getComments(5, null)`, `fetchNextPage` 뒤 `getComments(5, 'abc')`(첫 페이지의 `nextCursor: 'abc'`), `hasNext: false`면 `hasNextPage === false`
- `useCreateComment`: `mutate('안녕')` → `createComment(5, '안녕')`, 성공 뒤 `getComments`가 다시 불리고 `onSuccess` 1번
- `useDeleteComment`: 캐시에 댓글 [1, 2] → `mutate(1)` 직후 캐시 ids `[2]`; `deleteComment`가 reject하면 캐시 ids `[1, 2]`로 돌아오고 `onError` 1번, `onSuccess` 0번
- `useReportComment`: `mutate(9)` → `reportComment(5, 9)`

- [ ] **Step 2: 테스트 실행, 실패 확인**

Run: `npx jest src/features/comments`
Expected: FAIL(모듈 없음)

- [ ] **Step 3: `types.ts`, `api.ts`, `queries.ts`, `permissions.ts` 구현**

`api.ts`는 `@/shared/api/client`의 `api.get/post/delete`. 204 빈 본문은 홈의 `unlikePost`처럼 `api.delete<void>`로 받는다.

- [ ] **Step 4: 테스트 실행, 통과 확인**

Run: `npx jest src/features/comments`
Expected: PASS

- [ ] **Step 5: 커밋** — `git add src/features/comments && git commit -m "댓글 API와 Query 훅 추가"`

---

### Task 2: 홈 피드 댓글 수 갱신, 내 프로필 조회를 shared로

**Files:**

- Create: `src/shared/api/me.ts`, Test: `src/shared/api/me.test.tsx`
- Modify: `src/features/home/api.ts`(getMyProfile 제거), `src/features/home/queries.ts`(useMyProfile 제거, `adjustCommentCount` 추가), `src/features/home/types.ts`(MyProfile 제거), `src/features/home/components/home-header.tsx`(import 경로), `src/features/home/queries.test.tsx`
- Modify: `src/features/home/components/post-actions.tsx`(댓글 버튼 `onPress`)

**Interfaces:**

- Produces:
  - `shared/api/me.ts`: `type MyProfile = { nickName: string; profileImage: string | null }`, `getMyProfile()`(`GET /api/v1/users/me`), `meKeys = { me: () => ['me'] }`, `useMyProfile()`
  - `home/queries.ts`: `adjustCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1): void` — 피드 캐시에서 그 글의 `social.commentCount`를 delta만큼(0 밑으로 안 감), `social`이 null이면 그대로
  - `PostActions`의 댓글 버튼: `router.push({ pathname: '/post/[postId]/comments', params: { postId: String(post.id), authorId: String(post.author?.userId ?? ''), authorName: post.author?.nickname ?? '' } })`

- [ ] **Step 1: 실패하는 테스트** — `home/queries.test.tsx`에 `adjustCommentCount`: commentCount 3 → `+1`이면 4, `-1`이면 2, 0에서 `-1`이면 0, 다른 글은 그대로. `me.test.tsx`: `useMyProfile`이 `getMyProfile` 결과를 돌려준다. `home-screen.test.tsx`나 `post-item.test.tsx`에 댓글 버튼을 누르면 `router.push`가 위 인자로 불린다(`expo-router` 목).
- [ ] **Step 2: 실행, 실패 확인** — `npx jest src/features/home src/shared/api` → FAIL
- [ ] **Step 3: 구현** — 홈은 `useMyProfile`을 `@/shared/api/me`에서 가져온다
- [ ] **Step 4: 실행, 통과 확인** — 같은 명령 PASS
- [ ] **Step 5: 커밋** — "피드 댓글 수 갱신 함수 추가, 내 프로필 조회를 shared로 옮김"

---

### Task 3: 세션에 내 회원 id 보관

**Files:**

- Modify: `src/features/auth/session-store.ts`, `src/features/auth/token-store.ts`, `src/app/profile-setup/index.tsx`
- Test: `src/features/auth/token-store.test.ts`

**Interfaces:**

- Produces: `useSessionStore`의 `userId: number | null`(처음 null). `USER_ID_KEY = 'tooplay.userId'`. `saveSession({ accessToken, refreshToken, userId }: AuthTokens & { userId?: number })` — `userId`가 있으면 secure store에 문자열로 저장하고 세션에 넣는다. 없으면(재발급) secure store에서 읽어 넣는다. `clearSession`은 `USER_ID_KEY`도 지우고 `userId: null`
- Consumes: 로그인 응답의 `userId`(`applyLoginResponse`가 `saveSession`에 넘김), 가입 완료는 라우트가 `signup.userId`를 넘긴다

- [ ] **Step 1: 실패하는 테스트** — 기존 `expo-secure-store` 목으로: 기존 회원 로그인 뒤 `useSessionStore.getState().userId === 42`이고 `setItemAsync('tooplay.userId', '42', …)`; 저장된 `'42'`가 있을 때 `restoreSession()` 뒤 `userId === 42`; 저장된 값이 없으면 `null`; `clearSession()` 뒤 `deleteItemAsync('tooplay.userId', …)`와 `userId === null`
- [ ] **Step 2: 실행, 실패 확인** — `npx jest src/features/auth`
- [ ] **Step 3: 구현**
- [ ] **Step 4: 실행, 통과 확인**
- [ ] **Step 5: 커밋** — "로그인한 회원 id를 세션에 보관"

---

### Task 4: 문구와 댓글 조각 컴포넌트

**Files:**

- Create: `src/shared/i18n/locales/{ko,ja}/comments.json`, `src/features/comments/components/comment-item.tsx`, `emoji-bar.tsx`, `comment-input.tsx`
- Modify: `src/shared/i18n/resources.ts`, `src/shared/i18n/locales/{ko,ja}/errors.json`
- Test: `src/features/comments/components/comment-item.test.tsx`, `emoji-bar.test.tsx`, `comment-input.test.tsx`

**Interfaces:**

- Produces:
  - 문구 키(ko 값): `comments.title` "댓글", `comments.unknownAuthor` "알 수 없음", `comments.placeholder` "{{name}}님에게 댓글 추가", `comments.placeholderNoName` "댓글 추가", `comments.post` "게시", `comments.empty` "아직 댓글이 없어요", `comments.emptyDescription` "첫 댓글을 남겨 보세요", `comments.delete` "삭제", `comments.report` "신고", `comments.cancel` "취소", `comments.deleteConfirm` "댓글을 삭제할까요?", `comments.reportConfirm` "이 댓글을 신고할까요?", `comments.reported` "신고했어요", `comments.loadError` "댓글을 불러오지 못했어요"; ja는 같은 키로 번역
  - `errors.json`: `COMMENT_001` "삭제할 수 없는 댓글이에요", `COMMENT_013` "댓글 내용을 입력해 주세요", `COMMENT_014` "댓글은 500자까지 쓸 수 있어요"(ja도)
  - `CommentItem({ comment, onLongPress }: { comment: PostComment; onLongPress: (comment: PostComment) => void })` — 사진(원 36, 없으면 `personFill`), 닉네임(`variant="s"`) + 상대 시간(`variant="xs"`, `tone="secondary"`), 내용
  - `QUICK_EMOJIS = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'] as const`, `EmojiBar({ onPick }: { onPick: (emoji: string) => void })`
  - `CommentInput({ value, onChangeText, onSubmit, submitting, placeholder, avatarUrl }: { value: string; onChangeText: (text: string) => void; onSubmit: () => void; submitting: boolean; placeholder: string; avatarUrl: string | null })` — `maxLength={COMMENT_MAX_LENGTH}`, "게시"는 `value.trim()`이 비었거나 `submitting`이면 비활성

- [ ] **Step 1: 실패하는 테스트**
  - `CommentItem`: 닉네임, 내용, 상대 시간이 보인다; `author: null`이면 "알 수 없음"; 길게 누르면 `onLongPress(comment)`
  - `EmojiBar`: 이모지 8개, "🔥"를 누르면 `onPick('🔥')`
  - `CommentInput`: `value=''`/`'   '`이면 "게시" 비활성(누르면 `onSubmit` 0번); `'안녕'`이면 눌러서 `onSubmit` 1번; `submitting`이면 비활성; 입력창 `maxLength` 500
  - `resources.test.ts`는 기존 그대로 ko/ja 짝을 검사한다
- [ ] **Step 2: 실행, 실패 확인** — `npx jest src/features/comments/components src/shared/i18n`
- [ ] **Step 3: 구현** — 간격, 글자는 `spacing`, `typography`, `layout` 토큰
- [ ] **Step 4: 실행, 통과 확인**
- [ ] **Step 5: 커밋** — "댓글 문구와 댓글 줄, 이모지 줄, 입력창 컴포넌트 추가"

---

### Task 5: 댓글 시트 화면과 경로

**Files:**

- Create: `src/features/comments/comments-sheet-screen.tsx`, `src/app/post/[postId]/comments.tsx`
- Modify: `src/app/_layout.tsx`(로그인 영역에 시트 등록)
- Test: `src/features/comments/comments-sheet-screen.test.tsx`

**Interfaces:**

- Consumes: Task 1 훅과 `canDeleteComment`, Task 2 `useMyProfile`과 `adjustCommentCount`, Task 3 `useSessionStore(s => s.userId)`, Task 4 컴포넌트
- Produces: `CommentsSheetScreen({ postId, postAuthorId, postAuthorName, myUserId, onCommentCountChange }: { postId: number; postAuthorId: number | null; postAuthorName: string | null; myUserId: number | null; onCommentCountChange: (delta: 1 | -1) => void })`
  - 라우트 파일: `useLocalSearchParams`로 `postId`, `authorId`, `authorName`을 읽어 숫자로 바꾸고(잘못된 `postId`면 `ErrorView`), `onCommentCountChange={(d) => adjustCommentCount(queryClient, postId, d)}`
  - 구조는 `features/terms/term-sheet-screen.tsx`의 시트 규칙을 따른다: 첫 자식 `<View collapsable={false} />`, 목록(FlatList)이 시트를 채우고, 아래 영역(이모지 줄 + 입력창)은 키보드 위로 올라가게 `KeyboardAvoidingView`(iOS `behavior="padding"`)로 감싼다
  - 머리: 가운데 `comments.title`, 아래 `colors.border` 구분선
  - 길게 누르기: `Alert.alert`로 메뉴(`canDeleteComment`면 "삭제", `comment.author?.id !== myUserId`면 "신고", "취소"). 삭제, 신고는 한 번 더 `Alert.alert` 확인
  - 작성 성공: 입력창 비우기, `onCommentCountChange(1)`. 삭제 성공: `onCommentCountChange(-1)`. 실패: `toast.show(getErrorMessage(error))`. 신고 성공: `toast.show(t('comments.reported'))`
  - 상태: 로딩 `LoadingView`, 에러 `ErrorView`(다시 시도 → `refetch`), 빈 목록 `EmptyView`, 끝에 닿으면 `fetchNextPage`

- [ ] **Step 1: 실패하는 테스트**(`../comments/api` 목, `Alert.alert` spy, 토스트는 `ToastProvider`로 감싼다)
  - 댓글 두 개가 보인다; 빈 목록이면 `comments.empty` 문구
  - 입력 후 "게시" → `createComment(5, '안녕')`, 입력창이 비고 `onCommentCountChange(1)`
  - "게시"를 두 번 빠르게 눌러도 `createComment` 1번(Review Focus 4)
  - 이모지 "😂"를 누르면 입력창 값 끝에 붙는다
  - 내 댓글을 길게 누르면 메뉴에 "삭제"가 있고 "신고"는 없다; 확인까지 누르면 `deleteComment(5, id)`와 `onCommentCountChange(-1)`
  - `createComment`가 `ApiError(400, 'COMMENT_014', …)`로 실패하면 토스트 "댓글은 500자까지 쓸 수 있어요", 입력한 글은 남는다
- [ ] **Step 2: 실행, 실패 확인** — `npx jest src/features/comments`
- [ ] **Step 3: 화면, 라우트, `_layout.tsx` 등록 구현**(옵션은 Global Constraints의 시트 값)
- [ ] **Step 4: 실행, 통과 확인**, 그리고 `npm run typecheck && npm run lint`
- [ ] **Step 5: 커밋** — "댓글 시트 화면과 경로 추가"

---

### Task 6: 시뮬레이터 확인과 마무리

- [ ] **Step 1:** 개발 서버를 띄운 상태로 시뮬레이터 피드에서 댓글 버튼 → 시트가 70%로 뜨고, 목록, 빈 화면이 보이는지 캡처
- [ ] **Step 2:** 입력창을 눌러 키보드를 올린다. 입력창과 이모지 줄이 키보드 바로 위에 보이는지 캡처. 가려지거나 시트가 이상하게 움직이면 `npx expo install react-native-keyboard-controller`, 루트에 `KeyboardProvider`, 아래 영역을 `KeyboardStickyView`로 바꾸고 `LANG=en_US.UTF-8 npx expo run:ios`로 다시 빌드한 뒤 다시 확인. 테스트 목은 `jest.setup.ts`에 둔다
- [ ] **Step 3:** 실제로 댓글을 하나 쓰고(내 글이나 테스트용 글에), 맨 위에 보이는지, 피드 댓글 수가 1 느는지, 지우면 되돌아가는지 확인
- [ ] **Step 4:** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` 모두 통과
- [ ] **Step 5:** `CLAUDE.md`에 댓글 시트 키보드 처리 방식을 한 줄 남기고(정해진 쪽으로), 커밋 — "댓글 시트 키보드 처리 확인"
