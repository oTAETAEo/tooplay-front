# 글 더 보기 메뉴 시트 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 홈 피드, 글 상세, 쇽의 ⋮ 버튼으로 내 글(수정·아카이브·영구 삭제) / 남의 글(신고) 바텀시트를 띄우고, 아카이브·삭제 API를 잇는다.

**Architecture:** `app/post/[postId]/menu.tsx` formSheet 라우트가 새 기능 `features/post-menu`의 `PostMenuSheetScreen`을 그린다. 성공하면 `shared/api/post-removal`의 `notifyPostRemoved(postId)`로 알리고, 홈·쇽·프로필 기능과 shared 쇽 격자가 `app/_layout.tsx`에서 이은 리스너로 자기 캐시에서 그 글을 뺀다. 글 상세는 자기 글이 빠지면 다시 보일 때 뒤로 간다.

**Tech Stack:** Expo SDK 58, expo-router formSheet, TanStack Query v5, i18next, RNTL v14.

**Spec:** `docs/superpowers/specs/2026-12-13-post-menu-sheet-design.md`

## Global Constraints

- 의존 방향 `app → features → shared`. 기능끼리 import 금지. 색은 `useTheme()`만, 문구는 `t()`만(ko·ja 함께).
- 삭제는 아카이브된 글만 받는다: 영구 삭제 = `POST /api/v1/post/{id}/archive` → `DELETE /api/v1/post/{id}`. 아카이브가 `POST_024`이면 삭제로 넘어간다.
- 수정하기, 신고하기는 시트만 닫는다(기능은 다음 작업).
- 끝내기 전 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.

## Review Focus

- 영구 삭제 중 아카이브는 됐는데 삭제가 실패: 글은 목록에서 빠지고(아카이브됨) 에러 토스트가 뜬다. → Task 2 테스트.
- 이미 아카이브된 글을 영구 삭제(`POST_024`): 삭제까지 간다. → Task 2 테스트.
- 처리 중 카드 연타: 요청은 한 번만 간다. → Task 3 테스트.
- 작성자 id가 없는 글(`authorId` 빈 값): 내 글로 보지 않아 신고하기만 보인다. → Task 3 테스트.
- 글 상세에서 지운 뒤 시트가 닫히면 상세도 닫힌다. → Task 4 테스트(훅).

---

### Task 1: 글이 빠졌다 알림과 캐시 정리

**Files:**

- Create: `src/shared/api/post-removal.ts`, `src/shared/api/post-removal.test.ts`
- Modify: `src/shared/api/shok-tiles.ts`(격자에서 빼기), `src/features/home/queries.ts`, `src/features/shok/queries.ts`, `src/features/profile/queries.ts`, 각 `queries.test.tsx`, `src/app/_layout.tsx`

**Interfaces:**

- Produces: `subscribePostRemovals(listener: (postId: number) => void): () => void`, `notifyPostRemoved(postId: number): void`; `connectShokTilesToPostRemovals(qc)`, `connectHomeToPostRemovals(qc)`, `connectShokToPostRemovals(qc)`, `connectProfileToPostRemovals(qc)` — 모두 `(queryClient: QueryClient) => () => void`.

- [ ] 테스트: 구독하면 `notifyPostRemoved(7)`에 7을 받고, 해지하면 받지 않는다.
- [ ] 테스트(각 기능): 캐시에 글 1·2가 있을 때 connect 후 `notifyPostRemoved(1)`이면 캐시에 2만 남는다(홈 `activitySimples`, 쇽 피드 + 단건 `shokKeys.post(1)` 제거, 프로필 `items`(postId), 쇽 격자 `posts`(postId)). 프로필은 `meKeys.me()`도 무효화.
- [ ] 구현 후 `_layout.tsx`에서 네 connect를 부른다.
- [ ] 커밋.

### Task 2: post-menu API와 뮤테이션

**Files:**

- Create: `src/features/post-menu/api.ts`, `api.test.ts`, `queries.ts`, `queries.test.tsx`
- Modify: `src/shared/i18n/locales/{ko,ja}/errors.json`(`POST_003`, `POST_005`, `POST_026`)

**Interfaces:**

- Produces: `archivePost(postId)`, `deletePost(postId)` (api); `useArchivePost()`, `useDeletePostPermanently()` — `useMutation<void, unknown, number>`. 성공 또는 아카이브까지 된 뒤 실패면 `notifyPostRemoved(postId)`.

- [ ] 테스트(api): 경로와 메서드가 `POST /api/v1/post/5/archive`, `DELETE /api/v1/post/5`.
- [ ] 테스트(queries): 영구 삭제는 archive 다음 delete를 부르고 알림 1회; archive가 `ApiError POST_024`면 delete를 부른다; archive 성공 후 delete 실패면 알림은 가고 에러가 난다; archive가 다른 에러면 delete도 알림도 없다.
- [ ] 구현, 커밋.

### Task 3: 메뉴 시트 화면과 라우트

**Files:**

- Create: `src/features/post-menu/post-menu-sheet-screen.tsx`, `post-menu-sheet-screen.test.tsx`, `src/app/post/[postId]/menu.tsx`, `src/shared/i18n/locales/{ko,ja}/postMenu.json`
- Modify: `src/shared/i18n/resources.ts`, `src/shared/ui/icon.tsx`(`borderColor`, `archive`, `delete`, `report`), `src/app/_layout.tsx`(menu 화면 옵션), `src/shared/lib/post-routes.ts`(`openPostMenu({ postId, authorId })`)

**Interfaces:**

- Produces: `PostMenuSheetScreen({ postId, isMine, onClose })`, `openPostMenu({ postId: number; authorId?: number | null })`.

- [ ] 테스트: `isMine`이면 수정하기·아카이브·영구 삭제하기, 아니면 신고하기만; 수정·신고는 `onClose`; 아카이브는 요청 후 토스트 `postMenu.archived`와 `onClose`; 영구 삭제는 Alert 확인 뒤에만 요청, 끝나면 토스트 `postMenu.deleted`; 처리 중 다시 눌러도 요청 1회; 실패는 `getErrorMessage` 토스트.
- [ ] 구현: 시트 바탕 `surfaceSubtle`, 카드 `surfaceElevated` 둥근 16, 높이 56, 카드 사이 12, 좌우 16, 위 손잡이 아래 여백. 삭제 글자·아이콘 `danger`. 라우트는 세션 `userId`와 `authorId`로 `isMine`을 정한다.
- [ ] 커밋.

### Task 4: ⋮ 버튼 연결과 상세 닫기

**Files:**

- Modify: `src/shared/ui/post-author-row.tsx`(`onMorePress`), `src/features/home/components/post-item.tsx`, `src/features/post-detail/post-detail-screen.tsx`, `src/features/shok/components/shok-actions.tsx`
- Create: `src/shared/lib/use-leave-when-post-removed.ts` + 테스트

**Interfaces:**

- Consumes: `openPostMenu`, `subscribePostRemovals`.
- Produces: `useLeaveWhenPostRemoved(postId: number, leave: () => void)` — 글이 빠지면, 화면이 보일 때(focus) `leave`를 한 번 부른다.

- [ ] 테스트: 훅이 알림을 받고 포커스 상태에서 leave 1회; 다른 글 id면 부르지 않음. 홈·쇽 ⋮ 누르면 `openPostMenu`가 글 id·작성자 id로 불린다.
- [ ] 구현, 커밋. 시뮬레이터 확인.
