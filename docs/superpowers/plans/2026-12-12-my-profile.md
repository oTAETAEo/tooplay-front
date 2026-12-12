# 내 프로필 탭 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 프로필 탭에 내 프로필 머리와 사진·쇽 두 탭의 3열 격자를 보인다.

**Architecture:** `src/features/profile/`(api → queries → screen). 화면은 3열 `FlatList` 하나에 머리와 탭을 헤더로 둔다. 라우트 `src/app/(tabs)/profile.tsx`는 화면만 렌더링한다.

**Tech Stack:** Expo Router, TanStack Query(useQuery, useInfiniteQuery), expo-image, i18next, RNTL v14.

**Spec:** `docs/superpowers/specs/2026-12-12-my-profile-design.md`

> **바뀜 (2026-12-12):** 사진·쇽 두 탭과 `/my/shok`·v1 갤러리 조합은 격자 하나(갤러리 v2, `getMyProfileGrid`/`useMyProfileGrid`, `GridTile`의 쇽·여러 장 표시)로 바뀌었다. 아래 Task 2·3의 탭과 사진 고르기(`toPostPhotos`) 내용은 지난 기록이다. 지금 동작은 설계 문서를 따른다.

## Global Constraints

- 색 값 직접 금지, `useTheme()`의 `colors`만. 문구는 `t('profile.*')`, ko/ja 둘 다 `resources.ts`에 등록.
- 아이콘은 `Icon`(기존 `photoLibrary`, `motionPlay`, `playCircle`), 이미지는 `expo-image`.
- 쿼리 키는 `queries.ts` 안에서만. 커서는 해석하지 않고 그대로 넘긴다. 끝은 `hasNext`로 판단.
- 탭 화면 목록에 탭 바만큼 아래 여백을 두지 않는다.

## Review Focus

- 같은 글의 사진이 두 페이지에 걸쳐 오면 칸이 두 번 생기지 않아야 한다 → Task 2 `toPostPhotos` 테스트.
- 쇽 글에 `thumbnail`이 없거나(백엔드 반영 전 응답처럼 필드 자체가 없음) null이면 제목 칸이 나와야 한다 → Task 3 화면 테스트.
- 프로필 머리 요청만 실패하면 에러 화면과 다시 시도 → Task 3 화면 테스트.
- 상태 메시지가 null/빈 문자열이면 줄을 그리지 않는다 → Task 3 화면 테스트.
- 고른 탭이 비었으면 그 탭의 빈 화면 문구를 보인다 → Task 3 화면 테스트.

---

### Task 1: API와 타입

**Files:** Create `src/features/profile/{types.ts,api.ts,api.test.ts}`

**Interfaces — Produces:**

- `MyProfile = { nickName: string; statusMsg: string | null; profileImage: string | null; followerCount; followingCount; friendCount; galleryCount; activityCount: number }`
- `GalleryItem = { mediaId: number; postId: number; thumbnail: string | null; mediaUrl: string | null; contentType: 'PHOTO' | 'VIDEO' }`, `GalleryPage = { galleries: GalleryItem[]; nextCursor: number | null; hasNext: boolean }`
- `MyShokPost = { id: number; title: string | null; body: string | null; createdAt: string; thumbnail?: string | null; contentType?: 'PHOTO' | 'VIDEO' | null }`, `MyShokPage = { posts: MyShokPost[]; nextCursor: string | null; hasNext: boolean }`
- `getMyProfile()`, `getMyGallery(cursor?: number)`, `getMyShok(cursor?: string)`, `PROFILE_GRID_PAGE_SIZE = 30`

- [ ] 테스트: `getMyProfile` → `api.get('/api/v1/users/me')`; `getMyGallery()` → `('/api/v1/users/me/profile/gallery', { params: { size: 30 } })`, `getMyGallery(129)` → params `{ cursor: 129, size: 30 }`; `getMyShok('abc')` → `('/api/v1/my/shok', { params: { cursor: 'abc', size: 30 } })`
- [ ] 실패 확인 → 구현 → 통과 확인

### Task 2: 쿼리 훅과 사진 고르기

**Files:** Create `src/features/profile/{queries.ts,queries.test.tsx,post-photos.ts,post-photos.test.ts}`

**Interfaces — Produces:** `profileKeys`, `useMyProfile()`, `useMyGallery()`(pageParam `number | undefined`), `useMyShok()`(pageParam `string | undefined`), `toPostPhotos(items: GalleryItem[]): { postId: number; thumbnail: string }[]`

- [ ] `toPostPhotos` 테스트: VIDEO 제외, 같은 postId는 처음 것만, 썸네일 없으면 `mediaUrl`, 둘 다 없으면 제외, 순서 유지
- [ ] `useMyGallery` 테스트: 첫 호출 `getMyGallery(undefined)`, `hasNext`면 다음 호출에 `nextCursor` 그대로, `hasNext: false`면 `hasNextPage` false. `useMyShok` 같은 방식(문자열 커서)
- [ ] 실패 확인 → 구현 → 통과 확인

### Task 3: 화면, 라우트, 문구

**Files:** Create `src/features/profile/{profile-screen.tsx,profile-screen.test.tsx,components/profile-header.tsx,components/profile-tabs.tsx,components/grid-tile.tsx}`, `src/shared/i18n/locales/{ko,ja}/profile.json`; Modify `src/shared/i18n/resources.ts`, `src/app/(tabs)/profile.tsx`, `src/shared/ui/video-badge.tsx`(선택 `size` prop, 기본 48)

- [ ] 화면 테스트: 닉네임·상태 메시지·숫자 네 개 표시 / 상태 메시지 없으면 안 보임 / 사진 탭 칸 누르면 `useOpenPost`로 그 postId / 쇽 탭 누르면 쇽 칸, 썸네일 없는 글은 제목 / 영상 칸에 재생 표시 / 빈 탭 문구 / 프로필 실패 시 에러 화면 / 프로필 편집 누르면 준비 중 토스트
- [ ] 실패 확인 → 구현 → 통과 확인
- [ ] typecheck, lint, format:check, test 통과 → 시뮬레이터 스크린샷 확인 → 커밋
