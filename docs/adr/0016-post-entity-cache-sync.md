# ADR-0016: 게시글 도메인 캐시 동기화 계층 (`shared/entities/post`)

**상태:** Accepted
**날짜:** 2026-12-15
**결정자:** 프로젝트 오너
**관련:** [ADR-0001](0001-frontend-architecture.md) 프론트엔드 아키텍처, [ADR-0004](0004-frontend-libraries-and-conventions.md) TanStack Query와 컨벤션

## 배경 (Context)

[ADR-0001](0001-frontend-architecture.md)에서 의존 방향을 `app → features → shared`로 정하고 기능끼리 서로 import하지 못하게 막았다. 초기에는 화면이 적어 문제가 없었지만, 기능이 10개를 넘으면서 같은 게시글(Post) 하나를 다섯 곳의 TanStack Query 캐시가 동시에 들고 있게 되었다.

- 홈 피드 (`features/home`)
- 쇽 피드와 단건 (`features/shok`)
- 글 상세 (`features/post-detail`)
- 내 프로필 전체·쇽 격자 (`features/profile`)
- 둘러보기·검색 쇽 격자 (`shared/api/shok-tiles`)

그동안 기능 간 직접 import를 피하려고 두 가지 우회 방식을 섞어 썼다.

1. **루트 레이아웃 수동 배선**: `app/_layout.tsx` 최상단에서 `connectHomeToPostRemovals`, `connectShokToPostEdits`, `connectShokToFollowChanges` 등 10개의 구독 함수를 일일이 불러 연결했다.
2. **라우트 파일 콜백 중계**: `app/post/[postId]/comments.tsx`가 세 기능의 `adjust*CommentCount`를 직접 부르고, `app/post/[postId]/index.tsx`가 `features/home`의 `setFeedLiked`와 `getFeedMap`을 꺼내 글 상세에 넘겼다.

이 방식에서 세 가지 문제가 드러났다.

- **상태 불일치 버그**: 수동 배선이 빠진 곳이 생겼다. 홈에서 누른 좋아요가 쇽 캐시에 반영되지 않고, 쇽에서 누른 좋아요가 홈과 상세에 반영되지 않으며, 상세에서 누른 좋아요도 홈에만 이어지고 쇽에는 반영되지 않았다.
- **라우트 비대화**: 라우트 파일은 화면 컴포넌트를 그리기만 해야 하는데(`CLAUDE.md`), 캐시 동기화와 지도 필드 이름 변환 로직이 라우트에 들어갔다.
- **확장 비용**: 글을 담는 새 화면(북마크, 태그 목록 등)이 생길 때마다 `_layout.tsx`와 여러 라우트 파일을 찾아다니며 연결 코드를 더해야 했다.

[ADR-0001](0001-frontend-architecture.md)의 "다시 볼 것"에서 *"기능이 10개를 넘거나 기능 간 공유 모델이 생기면 `shared/entities` 도입을 검토한다"*고 정해 두었고, 지금이 그 조건에 해당한다.

## 결정 (Decision)

`src/shared/entities/post/`에 게시글 도메인 캐시 동기화 계층을 둔다.

1. **캐시 어댑터 등록 (`registerPostCache`)**
   - 백엔드 API마다 응답 모양(`activitySimples`, `activity`, `items`, `posts`)이 다르므로 쿼리 키와 캐시 모양은 지금처럼 각 기능의 `queries.ts`(또는 `shared/api/shok-tiles.ts`)가 소유한다.
   - 대신 게시글 캐시를 가진 모듈은 자기 파일 안에서 `registerPostCache(adapter)`로 캐시 갱신 방법(`cancelQueries`, `setLiked`, `adjustCommentCount`, `removePost`, `invalidatePost`, `setAuthorFollowing`, `getMap`)을 등록한다.
   - `shared`는 여전히 `features`를 import하지 않는다(의존 방향 `app → features → shared` 유지).

2. **단일 도메인 동기화 연산과 공통 좋아요 훅 (`useTogglePostLike`)**
   - 좋아요: 홈, 쇽, 글 상세의 중복 뮤테이션 훅 세 개를 `shared/entities/post`의 `useTogglePostLike` 하나로 합친다. 어느 화면에서 누르든 등록된 모든 게시글 캐시를 함께 낙관적으로 바꾸고 실패하면 함께 되돌린다.
   - 댓글 수: `features/comments`의 댓글 생성·삭제 뮤테이션이 성공할 때 `syncPostCommentCount(queryClient, postId, delta)`를 직접 부른다. 댓글 라우트의 콜백 중계를 없앤다.
   - 수정·삭제: 글 수정(`features/post-edit`), 미디어 처리 완료(`shared/api/post-processing`), 아카이브·영구 삭제(`features/post-menu`)는 `syncPostEdited(queryClient, postId)`와 `syncPostRemoved(queryClient, postId)`를 부른다. 화면 닫기(`useLeaveWhenPostRemoved`)가 듣는 삭제 알림도 이 함수가 함께 보낸다.
   - 작성자 팔로우: `QueryClient` 밖에서 불리는 `shared/api/follow`의 팔로우 변경 알림은 `app/_layout.tsx`의 `connectPostCacheEvents(queryClient)` 한 줄이 받아 등록된 어댑터에 전달한다.
   - 경로 지도 폴백: 상세 API에 경로가 없는 옛 글은 `findCachedPostMap(queryClient, postId)`로 이미 받아 둔 피드 캐시에서 경로를 찾는다. 상세 라우트의 지도 변환 로직을 없앤다.

3. **흩어져 있던 게시글 도메인 조각 통합**
   - `shared/lib/post-social.ts`, `shared/api/post-removal.ts`, `shared/api/post-edit-events.ts`를 `shared/entities/post/` 아래로 모아 진입점을 하나로 통일한다.

## 검토한 다른 방법

| 방법                                                                      | 제외한 이유                                                                                                                                                                                                     |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 모든 화면 응답을 정규화된 단일 엔티티 테이블(`postsById`)로 분해해 저장   | 백엔드 API마다 내려주는 필드와 모양 차이가 크다(피드 요약, 쇽 미디어, 상세 그래프 채널, 격자 타일). 모든 목록 쿼리를 정규화·역정규화하면 TanStack Query의 페이지 캐시 단순함을 잃고 변경 범위가 과도하게 커진다 |
| 지금처럼 이벤트마다 `connect<기능>To<이벤트>`를 늘려 `_layout.tsx`에 나열 | 좋아요·댓글 수까지 합치면 루트 배선이 20줄을 넘고, 새 화면을 만들 때 루트 배선을 빠뜨려도 타입이나 린트가 잡아 주지 못한다                                                                                      |

## 결과 (Consequences)

- **해결되는 버그**: 홈, 쇽(피드·단건), 글 상세 어디에서 좋아요나 댓글을 바꾸든 다른 화면으로 돌아갔을 때 숫자와 하트가 즉시 일치한다.
- **얇아지는 라우트와 루트**: `app/post/[postId]/index.tsx`와 `app/post/[postId]/comments.tsx`에서 캐시 중계 코드가 사라지고, `app/_layout.tsx`의 10개 연결 호출이 `connectPostCacheEvents(queryClient)` 한 줄로 줄어든다.
- **쉬워지는 확장**: 게시글을 담는 새 화면이 생기면 그 기능의 `queries.ts`에서 `registerPostCache`만 부르면 된다. 루트 레이아웃이나 다른 기능·라우트 파일을 건드리지 않는다.
