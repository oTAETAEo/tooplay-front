# 피드 댓글 시트 설계

**날짜:** 2026-12-12
**크기:** 작은 기능(짧은 설계)

## 무엇을, 왜

피드 글의 댓글 버튼을 누르면 인스타그램처럼 아래에서 댓글 시트가 올라온다. 댓글을 읽고, 쓰고, 내 댓글을 지우고, 남의 댓글을 신고할 수 있다. 실제 백엔드에 연결한다.

## 범위

- 하는 것: 댓글 목록(무한 스크롤), 댓글 작성, 삭제, 신고, 이모지 빠른 입력, 피드의 댓글 수 갱신
- 하지 않는 것(사용자 결정): 답글, 댓글 좋아요. 백엔드에 없다(댓글 표에 부모 댓글 칸이 없고 좋아요 API도 없다). 화면에 자리도 두지 않는다
- 하지 않는 것(내 판단): 번역 보기, GIF, 시트 머리의 공유 버튼. 백엔드나 이번 목적과 상관이 없다

## 백엔드 계약 (team-tooplay/backend develop `b1c0d09e`에서 확인)

- `GET /api/v1/post/{postId}/comment?cursor=&size=20` → `{ comments: Item[], nextCursor, hasNext }`. 최신 댓글이 먼저 온다(id 내림차순). size 최대 50
  - `Item = { id, content, createdAt(UTC), author: { id, nickname, profileImageUrl } | null }`
- `POST /api/v1/post/{postId}/comment` `{ content }` → 201, `{ commentId }`. content는 공백만은 안 되고 500자까지. 글의 댓글 수가 1 는다
- `DELETE /api/v1/post/{postId}/comment/{commentId}` → 204(본문 없음). 댓글 작성자나 글 작성자만 지울 수 있다. 아니면 404 `COMMENT_001`. 글의 댓글 수가 1 준다
- `POST /api/v1/post/{postId}/comment/{commentId}/report` → 본문 없이 보내도 된다
- 에러 코드: `COMMENT_001`(지울 수 없는 댓글), `COMMENT_013`(내용 없음), `COMMENT_014`(500자 초과)

## 방식 (사용자가 A안 선택)

- **A. 앱의 기존 바텀시트 방식(선택):** Expo Router `formSheet` 경로로 띄운다. 프로젝트 규칙(바텀시트는 경로)을 따르고, 다른 화면(프로필, 쇽)에서도 같은 시트를 열 수 있다. 위험은 시트 안 키보드 처리
- B. `@gorhom/bottom-sheet`: 키보드 처리가 들어 있지만 새 라이브러리이고 경로 규칙에서 벗어난다
- C. 댓글 전체 화면: 키보드는 쉽지만 보여 준 모양(시트)이 아니다

## 화면

```
        ──            (손잡이)
          댓글
─────────────────────────────
(사진) 닉네임 3시간
       댓글 내용 여러 줄 ...
(사진) 닉네임 1일
       댓글 내용
   ...(아래로 내리면 다음 페이지)
─────────────────────────────
 ❤️ 🙌 🔥 👏 😢 😍 😮 😂        (누르면 입력창에 붙음)
(내 사진) [닉네임님에게 댓글 추가   ] 게시
```

- 시트: `formSheet`, 처음 높이 70%, 끝까지 늘릴 수 있다(`sheetAllowedDetents: [0.7, 1]`), 손잡이 보임
- 머리: 가운데 "댓글", 아래 구분선
- 댓글 한 줄: 프로필 사진(원), 닉네임 + 상대 시간(`formatRelativeTime`), 내용. 작성자가 없으면(탈퇴) "알 수 없음"과 기본 사진
- 길게 누르면 메뉴: 지울 수 있으면 "삭제", 내 댓글이 아니면 "신고", 그리고 "취소". 삭제와 신고는 한 번 더 묻는다
- 아래: 이모지 줄과 입력창. 입력창 왼쪽에 내 프로필 사진, 안내 문구는 "{글쓴이}님에게 댓글 추가". 글자가 있을 때만 "게시"가 눌린다. 500자에서 더 입력되지 않는다
- 로딩, 에러(다시 시도), 댓글 없음은 공용 `LoadingView`, `ErrorView`, `EmptyView`

## 동작

- 목록: `useInfiniteQuery`, 받은 `nextCursor`를 그대로 넘긴다
- 작성: 보내는 동안 "게시"를 막는다. 성공하면 입력창을 비우고 목록 첫 페이지를 다시 받아 새 댓글이 맨 위에 보이게 한다. 실패하면 입력한 글은 두고 `getErrorMessage`로 토스트
- 삭제: 목록에서 바로 빼고, 실패하면 되돌리고 토스트
- 신고: 성공하면 "신고했어요" 토스트
- 피드의 댓글 수: 작성, 삭제에 성공하면 홈 피드 캐시의 그 글 `commentCount`를 ±1 한다

## 구조 (내 판단)

- 새 기능 폴더 `features/comments/`: `comments-sheet-screen.tsx`, `components/`(댓글 한 줄, 이모지 줄, 입력창), `api.ts`, `queries.ts`, `types.ts`, 문구 `comments.json`(ko, ja)
- 경로 `src/app/post/[postId]/comments.tsx`, 로그인 영역(`Stack.Protected guard={signedIn}`) 안. 피드는 `router.push`로 `postId`, 글쓴이 `authorId`, `authorName`을 넘긴다
- 기능끼리 import하지 않는다. 피드 댓글 수 갱신은 라우트 파일이 이어 준다: 홈의 `queries.ts`가 `adjustCommentCount(queryClient, postId, delta)`를 내보내고, 라우트 파일이 시트에 `onCommentCountChange`로 넘긴다
- 내 프로필 사진(`GET /api/v1/users/me`)은 홈과 댓글이 함께 쓰므로 `shared/api`로 올린다
- 삭제 메뉴를 보이려면 내 회원 id가 필요하다. 로그인 응답의 `userId`를 리프레시 토큰과 함께 secure store에 두고(`token-store.ts`), 앱을 다시 열 때 세션에 넣는다. 이전에 로그인해 id를 모르는 경우에는 삭제를 보여 주고 서버가 거절하면(`COMMENT_001`) 토스트로 알린다
- 키보드: 먼저 `KeyboardAvoidingView`로 입력창을 키보드 위로 올린다. 시트 안에서 어색하면 `react-native-keyboard-controller`를 추가한다(네이티브라 다시 빌드)

## 빌더에게 남긴 것

- 이모지 8개의 정확한 모양과 간격, 줄 높이는 시안 스크린샷을 보고 맞춘다
- 문구(ko, ja)의 세부 표현
