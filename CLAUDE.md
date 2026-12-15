@AGENTS.md

# tooplay-front 프로젝트 규칙

이 프로젝트의 구조와 그 이유는 [docs/adr/0001-frontend-architecture.md](docs/adr/0001-frontend-architecture.md)에 있다. 아래는 코드를 쓸 때 지켜야 할 요약이다.

## 폴더와 의존 방향

```
src/app/        라우트만. 기능의 화면 컴포넌트를 렌더링하고 로직은 두지 않는다
src/features/   기능별 폴더 (auth, splash, ...). 화면, 조각 컴포넌트, 상태 훅, API, 타입을 함께 둔다
src/shared/     entities(여러 기능이 캐시를 함께 맞추는 도메인), theme(토큰, 폰트), ui(공용 컴포넌트), api(공통 HTTP 클라이언트), lib(날짜 같은 순수 함수)
```

- 의존은 `app → features → shared` 한 방향만 허용한다.
- `shared/`는 `features/`, `app/`을 import하지 않는다.
- 기능끼리 서로의 파일을 import하지 않는다. 함께 써야 하면 `shared/`로 올린다.
- 화면에서 `fetch`를 직접 쓰지 않는다. 화면 → 상태 훅 → 기능 API 파일 → `shared/api/client` 순서로 부른다.
- 토큰과 언어는 `shared/api/client`의 `configureApiClient`로 넣어 준다. shared가 features를 import하지 않기 위해서다.
- 로그인이 필요한 화면은 `app/_layout.tsx`의 `Stack.Protected guard={signedIn}` 안에 둔다. 세션 상태(`useSessionStore`)는 화면에서 읽기만 하고, 바꾸는 것은 `token-store.ts`만 한다.
- 로그인 뒤 탭 화면은 `src/app/(tabs)/`에 둔다(홈 `index`, `search`, `shok`, `profile`, `records`). 탭 바(`shared/ui`의 `BottomTabBar`)는 화면 아래에 붙어 있고 화면 위에 겹치지 않으니, 탭 화면 목록에 탭 바만큼 아래 여백을 따로 두지 않는다([ADR-0007](docs/adr/0007-home-feed-tabs-and-static-map.md)).
- 탭 틀은 expo-router `Tabs`가 아니라 직접 만든 `shared/ui/pager-tabs`의 `PagerTabs`다. 탭 화면들을 나란히 두고, 화면이 `shared/ui/tab-pager-swipe`의 `TabSwipeArea`로 감싼 곳(내 프로필 머리, 홈 글의 작성자 줄과 좋아요 줄 아래, 한 장뿐인 사진·영상·지도, 쇽 글의 작성자 줄)을 끌면 손가락을 따라 옆 탭으로 넘어간다. 두 파일은 제스처·라우터를 불러오니 `shared/ui` 묶음(index)에 넣지 않고 파일에서 바로 불러온다. 한 번 간 탭은 뒤에 그려 둔 채 남으니 화면에 있는지는 `useIsFocused`로 본다([ADR-0015](docs/adr/0015-pager-tabs-swipe-between-tabs.md)).
- 위 규칙은 `eslint.config.js`가 린트 에러로 막는다. 규칙을 끄거나 예외를 추가하지 말고, 코드를 올바른 계층으로 옮긴다.
- 새 기능 폴더를 만들면 규칙이 자동으로 적용된다(`src/features` 아래 폴더를 읽어서 만든다).

## API와 인증 ([ADR-0002](docs/adr/0002-api-and-auth-tokens.md))

- 백엔드 응답은 `{ result, code, message, data, timestamp }` 껍데기다. `shared/api/client`가 벗겨서 `data`만 돌려주고, 에러는 `ApiError`(code, message, fieldErrors)로 던진다. 화면에서 껍데기를 직접 다루지 않는다.
- 모든 요청에 `X-Client-Type: app` 헤더를 보낸다. 이 헤더가 있어야 백엔드가 리프레시 토큰을 본문으로 준다.
- 소셜 로그인 신규 회원의 가입 정보(`userId`, `signupTempToken`, `email`)는 세션 스토어의 `signup`(메모리)에만 둔다. 라우트 파일이 읽어 약관, 프로필 등록 화면에 props로 넘긴다.
- 리프레시 토큰은 `expo-secure-store`에만, 액세스 토큰은 메모리에만 둔다. AsyncStorage나 파일에 토큰을 쓰지 않는다.
- 토큰 저장, 재발급, 삭제는 `features/auth/token-store.ts` 한 곳에서만 한다. 401(`A004`)은 클라이언트가 한 번만 재발급하고 재시도한다.
- 개발 빌드는 `.env`의 `EXPO_PUBLIC_DEV_USER_ID`가 있으면 소셜 로그인 없이 그 회원으로 들어간다. 키체인에 리프레시 토큰이 없을 때 개발 서버의 임시 토큰(`POST /api/v1/users/temp-token`, 액세스 토큰만 60분)을 받고, 만료되면 다시 받는다(`features/auth/dev-user.ts`, `token-store.ts`). `__DEV__`가 아니면 쓰지 않는다.
- 날짜는 UTC 문자열로 받아 그대로 두고, 화면에 보여줄 때만 기기 시간대로 바꾼다. 목록 커서는 해석하지 않고 받은 `nextCursor`를 그대로 넘긴다. v2가 있는 API는 v2를 쓴다([ADR-0003](docs/adr/0003-app-identity-and-backend-contract.md)).
- 이 앱은 출시된 앱을 교체한다. `app.json`의 Bundle ID(`com.tooplay.front`), 패키지(`com.tooplay.app`), 스킴(`tooplay`)은 백엔드와 출시된 앱에 묶여 있으니 바꾸지 않는다. 앱 표시 이름(`TOOPLAY`)은 `expo.name` 하나로 정한다. prebuild가 iOS `CFBundleDisplayName`과 Android `app_name`(모든 언어)을 여기서 만든다. `expo.name`을 바꾸면 iOS `.app`과 실행 파일 이름(PRODUCT_NAME)도 바뀌니 다시 빌드한다. `dev:sim`은 앱을 이름이 아니라 Bundle ID로 찾는다. `slug`(`tooplay-front`, dev-client 스킴 `exp+tooplay-front`)는 그대로 둔다.

## 기능 폴더와 공통 도구 ([ADR-0004](docs/adr/0004-frontend-libraries-and-conventions.md))

- 기능 폴더는 `<이름>-screen.tsx`, `components/`, `api.ts`(백엔드 호출), `queries.ts`(TanStack Query 훅과 쿼리 키), `types.ts`, `schemas.ts`(zod, 폼이 있을 때)로 나눈다. 파일 이름은 kebab-case, export는 named export(라우트 파일만 default).
- 서버 데이터는 TanStack Query로 가져온다. `useEffect`에서 직접 불러오지 않는다. 커서 목록은 `useInfiniteQuery`, 쿼리 키는 `queries.ts` 안에서만 만든다.
- 전역 상태는 로그인 세션만 Zustand에 둔다. 서버에서 온 데이터를 Zustand에 복사하지 않는다.
- 아이콘은 `shared/ui`의 `Icon`으로 그린다. Material Symbols(Outlined)에서 SVG 경로를 가져와 `icon.tsx`에 추가한다. 아이콘을 PNG로 넣지 않는다.
- 이미지는 `expo-image`, 폼은 `react-hook-form` + `zod`, 날짜 표시는 `Intl`(`shared/lib/date.ts`)을 쓴다.
- 여러 줄 `TextInput`은 `shared/lib/use-recolor-input`의 `useRecolorInput(colors.text)`로 `key`·`ref`·`onFocus`·`onBlur`를 단다. iOS는 앱을 켠 채 라이트·다크가 바뀌어도 여러 줄 입력창에 이미 쓴 글자를 다시 칠하지 않아서, 색이 바뀌면 입력창을 새로 만들고 쓰던 중이면 포커스를 이어 준다. 한 줄 입력창은 필요 없다.
- 로딩, 에러, 빈 화면, 토스트는 `shared/ui`의 공용 컴포넌트(`LoadingView`, `ErrorView`, `EmptyView`, `useToast`)로 보여준다.
- 글 배치가 정해진 화면의 첫 불러오기는 `LoadingView` 대신 스켈레톤으로 보여 준다(지금은 쇽 탭과 이어 보기, `features/shok/components/shok-skeleton.tsx`). 뼈대는 `shared/ui`의 `SkeletonGroup`(한 박자로 숨 쉬기, 페이드, 화면 낭독기에는 "불러오는 중" 하나)과 `SkeletonBone`으로, 실제 컴포넌트의 배치 상수를 가져와 같은 자리에 그린다. 언제 보일지는 `shared/lib/use-skeleton-timing`(0.2초 안에 오면 안 보임, 보이면 최소 0.5초)이 정한다([설계](docs/superpowers/specs/2026-12-13-shok-skeleton-design.md)).
- 주황색 큰 버튼(시작하기, 확인 등)은 `shared/ui`의 `PrimaryButton`을 쓴다.
- 글 화면들이 함께 쓰는 조각은 `shared/ui`에 있다: 작성자 사진 `Avatar`, 글 머리 `PostAuthorRow`, 좋아요·댓글·공유 줄 `PostActionBar`, 동영상 재생 표시 `VideoBadge`, 운동 기록 줄 `WorkoutStats`(홈 피드와 쇽. 사진·영상 위에서는 `appearance="media"`), 경로 지도의 출발·도착 표시 `RouteMarkerDot`/`RouteMarkerLabel`, 가로 넘기기 장 위치 `usePageIndex`(+ `PageDots`). 글 상세 열기와 댓글 시트 열기는 `shared/lib/post-routes`의 `useOpenPost`, `openPostComments`, 작성자를 눌러 프로필 열기는 `shared/lib/profile-routes`의 `openProfile`(내 글이든 남의 글이든 인스타그램처럼 탭을 바꾸지 않고 탭 위에 `app/user/[userId].tsx`를 쌓는다. 내 id면 내 프로필, 아니면 `features/profile`의 `UserProfileScreen`), 게시글 캐시 동기화(좋아요 `useTogglePostLike`, 댓글 수·수정·삭제·작성자 팔로우·지도 폴백)는 `shared/entities/post`(각 기능의 `queries.ts`가 `registerPostCache`로 자기 캐시를 등록한다, [ADR-0016](docs/adr/0016-post-entity-cache-sync.md)), 팔로우·언팔로우는 `shared/api/follow`(성공하면 `subscribeFollowChanges`로 알리고 `app/_layout.tsx`의 `connectPostCacheEvents`가 등록된 글 캐시에 전달한다), 피드 중복 제거는 `shared/lib/unique`의 `uniqueById`를 쓴다. 두 기능 이상에서 같은 문구(좋아요, 공유, 더 보기 메뉴 등)는 `common.json`에 둔다.
- 공개 쇽 격자 목록(둘러보기, 쇽 검색)은 `shared/api/shok-tiles`의 `useShokTiles`를 쓴다(검색 탭 격자와 이어 보기가 같은 캐시를 쓴다). 이어 보기 열기는 `shared/lib/shok-routes`의 `useOpenShokViewer`, 검색창 입력 기다리기는 `shared/lib/use-debounced-value`를 쓴다.
- 바텀시트는 `app/_layout.tsx`에서 `presentation: 'formSheet'`로 띄운다. iOS에서는 react-native-screens가 화면의 첫 자식을 따라 내려가다 만난 ScrollView의 크기를 시트 전체로 덮어쓴다. 시트에 스크롤 본문과 버튼을 함께 두려면 `features/terms/term-sheet-screen.tsx`처럼 한다. 첫 자식으로 `<View collapsable={false} />`를 두고(없으면 다시 열 때 본문이 하얗게 빈다), 본문 ScrollView는 시트 전체를 채우고, 버튼은 `position: 'absolute'`로 아래에 겹치고, 본문 아래를 버튼 영역 높이만큼 비운다(ScrollView 아래에 버튼을 따로 두면 다시 열 때 본문 끝이 버튼 뒤로 숨는다).
- iOS 26은 끝까지 올라오지 않은 `formSheet`(70% 같은 높이)를 화면 가장자리에서 띄워 그려 양옆과 아래가 빈다. 중간 높이에서 열면서 화면을 꽉 채워야 하는 시트(댓글 시트)는 `@gorhom/bottom-sheet`로 그린다([ADR-0008](docs/adr/0008-comments-sheet-gorhom-bottom-sheet.md)). 라우트는 `presentation: 'transparentModal'`, `animation: 'none'`으로 띄우고, 시트가 닫히면 라우트 파일이 `router.back()`한다. `features/comments/comments-sheet-screen.tsx`처럼 머리는 `handleComponent`, 입력 영역은 `footerComponent`, 목록은 `BottomSheetFlatList`, 입력창은 `BottomSheetTextInput`으로 두고 키보드는 gorhom에 맡긴다. `footerComponent`에 넘기는 함수는 한 번만 만든다(바뀌면 입력창을 새로 만들어 입력 중인 글을 잃는다). 입력 영역은 gorhom의 `BottomSheetFooter` 대신 키보드 높이를 매 프레임 따라가는 뷰로 둔다(`BottomSheetFooter`는 키보드보다 먼저 한 번에 움직인다).
- 화면에 붙어 있는 시트(글 상세의 기록 시트)는 라우트 없이 `@gorhom/bottom-sheet`를 화면 안에 둔다(`features/post-detail/components/detail-sheet.tsx`). 아래·중간·위 세 높이에서 멈추고, 뒤에 깐 지도·사진은 시트 윗변 위치(`animatedPosition`)를 읽어 따라간다. 높이·위치 계산은 `features/post-detail/media-sheet-layout.ts`에 있다.
- 고르기만 하는 짧은 시트(선택지 카드 + 버튼)는 `sheetAllowedDetents: 'fitToContents'`로 띄우고 ScrollView를 쓰지 않는다(`features/profile-setup/option-sheet-screen.tsx`). iOS는 이런 시트 아래에 안전 영역을 스스로 더하므로 버튼 아래 여백에 `insets.bottom`을 더하지 않는다(Android만 더한다). 고른 값은 `router.dismissTo({ pathname, params })`로 원래 화면에 돌려주고, 원래 화면은 그 params를 확인한 뒤 폼에 넣는다.
- 피드의 경로 지도는 Mapbox 정적 이미지다(`features/home/map-image.ts`, ADR-0007). 토큰은 `.env`의 `EXPO_PUBLIC_MAPBOX_TOKEN`(공개 토큰 `pk.`만), 없으면 지도 장만 빠진다. Mapbox 로고와 저작권 표시는 끄지 않는다. 글 상세 지도는 `@rnmapbox/maps`(ADR-0009)로 그린다.
- 쇽 탭 동영상은 `expo-video`로 재생한다([ADR-0010](docs/adr/0010-shok-video-expo-video.md)). 보이는 글만 재생하고, 플레이어는 지금 글과 앞뒤 글에만 만든다(`features/shok/shok-screen.tsx`). 테스트는 `jest.setup.ts`의 가짜 플레이어(`jest.requireMock('expo-video').__players`)로 확인한다. 쇽의 댓글 버튼은 `openPostComments({ ..., overMedia: true })`로 시트를 연다. 시트는 "댓글" 머리 없이 손잡이만 두고, 60%로 열려 키보드가 올라오면 70%까지만 늘고(영상이 한 번 더 준다), 뒤를 어둡게 하지 않으며, 윗변 위치를 `shared/lib/media-sheet`의 `getMediaSheetTop()` 값에 매 프레임 쓴다. 쇽 글은 그 값으로 미디어를 시트 위 공간에 맞게 transform으로 줄인다(인스타그램 릴스 댓글처럼).
- 홈 피드와 글 상세의 동영상은 `shared/ui`의 `InlineVideo`로 그 자리에서 재생한다([ADR-0013](docs/adr/0013-inline-video-in-home-and-post-detail.md)). 인스타그램 피드처럼 가장 잘 보이는 것만 소리 없이 재생하고 소리 버튼으로 켠다. 영상을 누르면 멈추고 다시 튼다(글 상세로 가지 않는다). 플레이어는 지금 것과 앞뒤에만 만든다. 앱이 앞에 있는지는 `shared/lib/use-app-active`로 본다.
- 알림과 새 운동은 REST로 확인하고 웹소켓은 쓰지 않는다([ADR-0014](docs/adr/0014-notifications-rest-without-websocket.md)). 앱을 열 때, 앱이 앞으로 돌아올 때, 홈 탭으로 돌아올 때, 알림 화면을 열 때 확인하고, 운동 완료 시트(`MY_ACTIVITY`)도 그때 띄운다. 알림 API는 v2(커서, 조회와 읽음 분리)를 쓴다. 알림 문구는 서버 `messageText` 대신 종류와 보낸 사람 닉네임으로 문구 파일에서 만든다. 실시간은 푸시(FCM)로 한다.
- 푸시는 `@react-native-firebase/messaging`으로 FCM 토큰을 받고(서버가 FCM 토큰으로 보낸다), 권한·Android 채널(`default`)·iOS 푸시 권한은 `expo-notifications`로 둔다([ADR-0015](docs/adr/0015-push-notifications-fcm.md)). `features/notifications/components/push-watcher.tsx`가 로그인하면 토큰을 `PATCH /api/v1/users/fcm-token`으로 등록하고, 로그아웃하면 기기의 토큰을 지우고, 앞에서 받은 푸시는 `notificationKeys.all` 무효화 신호로만 쓰고(배너 없음), 누른 푸시는 알림 화면과 같은 곳(`presentation.ts`의 target)으로 연다. Firebase 설정 파일은 `firebase/<프로젝트>/`에 커밋하고 `app.config.ts`가 `FIREBASE_PROJECT`(기본 `tooplay` = TOOPLAY, 서버와 출시된 앱이 쓰는 프로젝트)로 고른다. `tooplay-prod`로 바꾸는 것은 운영 백엔드의 서비스 계정을 바꿀 때 함께 한다. Android 기본 알림 채널은 app.json의 expo-notifications `defaultChannel`과 루트 `firebase.json`의 `messaging_android_notification_channel_id`에 같은 값(`default`)을 둔다(다르면 매니페스트 합치기가 실패해 Android가 빌드되지 않는다). iOS는 RN Firebase 때문에 동적 프레임워크(`expo-build-properties`)로 빌드한다. 시뮬레이터는 FCM 토큰을 받지 못하니 받기·누르기는 실기기로 확인한다.
- 날짜는 `shared/lib/date.ts`의 `formatDate`, `formatDateTime`, `formatRelativeTime`으로 보여준다. Hermes에는 `Intl.RelativeTimeFormat`이 없으니 직접 쓰지 않는다.
- 컴포넌트 테스트는 React Native Testing Library v14로 쓴다. `render`와 `userEvent`는 `await`한다.
- 모든 테스트에 필요한 목(safe area 등)은 `jest.setup.ts`에 둔다. TanStack Query 훅 테스트는 `retry: false`, `gcTime: Infinity`로 클라이언트를 만들고 `afterEach`에서 `clear()`한다(안 하면 jest가 끝나지 않는다).
- 패키지는 처음 쓰는 작업에서 `npx expo install`로 추가한다. 웹 버전은 만들지 않는다.

## 다크 모드와 다국어 ([ADR-0005](docs/adr/0005-dark-mode-and-i18n.md))

- 화면과 컴포넌트에 색 값(`#FFFFFF`)을 쓰지 않는다. `useTheme()`의 이름 있는 색만 쓴다. 다크 값은 `tokens.ts`의 `darkColors`에서만 채운다. 다크 디자인이 나오기 전까지는 인스타그램 다크 화면에서 잰 값(`palette`의 `dark*`)을 쓰고, `app.json`은 `userInterfaceStyle: "automatic"`이다. 가입 흐름(스플래시, 로그인, 약관, 프로필 등록과 그 시트)은 그림이 밝은 바탕용이라 라우트 파일에서 `ColorSchemeOverride scheme="light"`로 감싸 라이트로 고정한다. 감싸개 밖(루트 레이아웃의 시트 옵션 등)에서 가입 화면 색을 정할 때는 `colors.light`를 쓴다.
- `eslint.config.js`의 다크 모드 규칙이 화면(`src/app`, `src/features`, `src/shared/ui`)의 색 값(`'#fff'`, `rgb(…)`, `color: 'white'` 같은 색 이름)과 `palette` import를 막는다. `transparent`는 된다. 상태 표시줄 색 고정(`StatusBar style="dark"`/`"light"`)과 `colors.light`·`colors.dark` 직접 읽기도 막고, 가입 흐름 파일(`eslint.config.js`의 `signupThemeLockFiles`)에서만 허용한다. 다른 화면은 루트 레이아웃의 `style="auto"`와 `useTheme()`을 따른다. 걸리면 `tokens.ts`에 용도 이름을 만들고 다크 값도 채운다. `tokens.test.ts`가 두 테마의 글자 대비(본문 4.5, 보조 3)와 다크의 그래프·강조색(4), 비활성 글자(3), 장 위치 점(2), 떠 있는 면·구분선이 바탕과 구분되는지를 잰다. 실패하면 기준을 낮추지 말고 다크 값을 고친다.
- 화면에 보이는 문구는 직접 쓰지 않고 i18next 키로 쓴다(`t(...)`). 언어는 한국어(`ko`)와 일본어(`ja`), 문구 파일은 `shared/i18n/locales/{ko,ja}/<기능>.json`.
- 새 문구 파일은 `shared/i18n/resources.ts`에 ko, ja 둘 다 등록한다. 키는 파일 이름으로 시작한다(`t('auth.continueWithGoogle')`). 한쪽 언어만 추가하면 테스트가 실패한다.
- 에러를 화면에 보여줄 때는 `getErrorMessage(error)`를 쓴다(`shared/i18n`). 화면에서 쓸 새 에러 코드는 `errors.json`에 추가한다.
- 에러는 서버 `message` 대신 `code`로 문구 파일에서 찾는다. 문구 파일에 없는 코드면 한국어일 때만 서버 `message`(한국어뿐이다)를 쓰고, 그 밖에는 HTTP 상태별 문구(`errors.HTTP_404` 등)를 쓴다. 모든 요청에 `Accept-Language`를 보낸다.
- 문구를 추가하거나 바꾸면 ko와 ja를 함께 고친다. 일본어는 개발자 초안이니 PR 본문에 일본어 검토가 필요하다고 적는다. 일본어 문구에 한글이 남아 있으면 테스트가 실패한다.
- 숫자를 넣는 문구는 `{{n}}`으로 쓴다(`count`는 i18next가 복수형 키를 찾는다). 숫자와 이름을 코드에서 이어 붙이지 않고(`` `${n} ${name}` ``) 보간 키(`'{{n}} {{name}}'`)로 만들어 언어마다 어순을 바꿀 수 있게 한다.
- 숫자와 날짜는 `shared/lib`의 `formatCount`, `formatCompactCount`, `formatDate` 등으로 보여 준다. `toLocaleString`은 기기 지역 설정을 따라 앱 언어와 어긋난다.
- `eslint.config.js`의 다국어 규칙이 코드 속 한글·가나·한자 문자열, JSX 안의 글자, `accessibilityLabel`·`placeholder` 문자열, 화면의 `error.message`, `toLocaleString`, `t()`의 `count`를 막는다. 걸리면 규칙을 끄지 말고 문구 파일로 옮긴다. `new Error('…')` 같은 개발자용 메시지와 테스트 파일은 규칙 밖이다.
- `app.json`의 네이티브 문구(권한 안내 등)도 화면 문구다. 추가할 때 app.json의 `locales`로 ko, ja를 둔다. 문구는 `languages/{ko,ja}.json`의 `ios` 아래에 Info.plist 키 이름(`NSPhotoLibraryUsageDescription` 등)으로 쓰고, 플러그인 설정(`photosPermission` 등)에는 한국어를 그대로 둔다(목록에 없는 언어의 기본값). 바꾸면 다시 빌드한다. Android 권한 창은 시스템 문구라 앱 문구가 없다.

## Figma 시안 구현

- 시안 기준은 360×800 프레임이다. 원본 시안은 `docs/design/`에 둔다.
- 측정한 수치는 상수로 두고, 무엇을 기준으로 잰 값인지 주석을 단다.
- 세로 위치는 화면 높이 비율, 가로 위치는 화면 가운데를 기준으로 계산한다. 그래야 다른 크기의 기기에서도 시안과 같은 느낌이 난다.
- 색, 간격, 글자 스타일은 `shared/theme` 토큰을 쓴다. 새 값이 필요하면 토큰에 추가한다.
  - 색은 두 층이다. `palette`는 Figma Color guide의 이름과 값 그대로(화면에서 직접 쓰지 않음), `colors`는 용도별 이름(`text`, `primary`, `border` 등)이다. 화면은 `colors`만 쓴다.
  - 글자는 Figma 텍스트 스타일 이름 그대로 `typography.xl / l / m / s / xs`다. 줄 높이는 Figma "Auto"라 지정하지 않는다.
  - 레이아웃은 `layout`(좌우 마진 16, 열 간격 8, 4열)을 쓴다.
- 폰트는 Pretendard JP다(한국어, 일본어 공용. 라이선스는 `assets/fonts/PretendardJP-OFL.txt`). `fontFamily.medium`처럼 굵기별 이름을 쓰고, `fontWeight`는 지정하지 않는다.
- 이미지는 `name.png`, `name@2x.png`, `name@3x.png` 세 벌을 둔다. 3x 원본에서 `sips -z`로 줄여서 2x, 1x를 만든다.
- 이미지를 새로 추가하면 개발 서버를 `npx expo start --clear`로 다시 띄운다. 그러지 않으면 2x, 3x 파일이 인식되지 않는다.

## 작업 환경과 확인

- Node 24를 쓴다. Expo SDK 58은 Node 22.13 이상이 필요하다.
- Expo Go는 쓰지 않는다. 개발 빌드(`npx expo run:ios`)에서 개발하고, 개발 서버는 `npx expo start`로 띄운다. CocoaPods가 UTF-8 로케일을 요구하니 `LANG=en_US.UTF-8`로 빌드한다. 네이티브 라이브러리를 넣거나 app.json을 바꾸면 다시 빌드한다([ADR-0006](docs/adr/0006-social-login-and-development-build.md)). `ios/`, `android/`는 만들어지는 폴더라 커밋하지 않는다.
- 여러 세션(worktree)이 동시에 일하므로 앱은 세션마다 `npm run dev:sim`으로 띄운다(`scripts/dev-sim.js`). 이 worktree 전용 시뮬레이터 `tooplay-<worktree 이름>`(메인 체크아웃은 `tooplay-main`)을 만들어 켜고, 8082부터 빈 포트로 이 worktree의 개발 서버를 띄우고, 개발 빌드를 설치해 그 포트에 붙인 뒤, 앱이 실제로 그 서버에서 번들을 받는지 확인한다. 상태는 `npm run dev:sim status`, 정리는 `npm run dev:sim:stop`(서버와 시뮬레이터 종료), `npm run dev:sim:down`(시뮬레이터까지 삭제)이다.
- 개발 빌드에는 `expo-dev-client`가 있다([ADR-0011](docs/adr/0011-dev-client-and-tunnel.md)). 앱은 마지막으로 연 개발 서버를 다시 열고, 닿지 않으면 서버 고르는 화면을 보인다. Xcode 27.1 이상에서 빌드한다(27.0에서는 `expo-dev-launcher`가 빌드되지 않는다).
- 메인 체크아웃은 사용자가 실기기로 확인하는 곳이고, 그 개발 서버는 8081을 쓴다. 세션은 8081을 쓰지 않는다(`dev:sim`은 8082부터 고른다). 실기기는 `npx expo start`의 QR을 폰 카메라로 찍어 붙는다. 폰과 맥이 같은 네트워크에 없으면 `npx expo start --tunnel`로 띄운다(인터넷만 되면 붙지만 느리고 주소가 공개된다).
- 다른 세션의 시뮬레이터, 그 안의 앱, 개발 서버는 끄거나 바꾸지 않는다. 시뮬레이터 도구(스크린샷, 탭)를 쓸 때는 기기를 비워 두지 말고 내 시뮬레이터 이름(`tooplay-<worktree 이름>`)을 넘긴다. 비워 두면 다른 세션이 켠 시뮬레이터를 잡을 수 있다.
- `dev:sim`은 개발 빌드를 설치하고 실행 인자 `--initialUrl http://localhost:<포트>`로 켜서 이 worktree의 서버에 붙인다(`xcrun simctl launch --terminate-running-process <내 기기> com.tooplay.front --initialUrl http://localhost:<포트>`). 그 뒤로는 앱을 그냥 켜도 마지막으로 연 이 서버를 다시 연다. 딥링크(`simctl openurl`)는 시뮬레이터마다 처음 한 번 'TOOPLAY에서 열겠습니까?' 확인 창을 띄워 멈추니 쓰지 않는다. dev-client가 없는 예전 빌드는 거절하니 `LANG=en_US.UTF-8 npx expo run:ios`로 다시 빌드한다. 화면이 이상하면 `npm run dev:sim status`로 먼저 확인한다.
- 끝내기 전에 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`를 통과시킨다.
- CI(`.github/workflows/ci.yml`)가 `main`으로 가는 PR과 `main` 푸시마다 같은 확인 절차를 돌린다. 비공개 저장소라 GitHub Free의 월 2,000분 무료 한도 안에서만 돌도록 `ubuntu-latest` 러너 한 대, 잡 하나만 쓴다. macOS 러너(1분이 10분으로 계산됨), 큰 러너, 매트릭스, 네이티브 빌드는 넣지 않는다.
- 테스트는 대상 파일 옆에 `<이름>.test.ts(x)`로 둔다. 로직(API 클라이언트, 상태 훅, 폼 검증)은 테스트를 먼저 쓴다.
- 화면을 바꿨다면 iOS 시뮬레이터에서 스크린샷을 찍어 `docs/design/`의 시안과 비교한다.
- 스플래시는 1.5초 정도만 보인다. 캡처하려면 `HOLD_MS`를 잠시 늘렸다가 반드시 원래대로 되돌린다.

## 브랜치와 머지

- 저장소는 GitHub `oTAETAEo/tooplay-front`(비공개)이고 원격 이름은 `origin`이다.
- `main`에 직접 커밋하거나 푸시하지 않는다. 작업은 최신 `main`(`git switch main && git pull --ff-only`)에서 브랜치를 따서 시작한다. 이름은 `feat/<무엇>`, `fix/<무엇>`, `docs/<무엇>`, `chore/<무엇>`(kebab-case)이다.
- 브랜치 하나에는 기능이나 수정 하나만 담고, 며칠 안에 머지한다.
- 머지 전에 `git fetch && git rebase origin/main`으로 최신 `main` 위에 올리고, 위의 확인 절차(typecheck, lint, format:check, test)를 다시 통과시킨다.
- 머지는 PR로 한다. `git push -u origin <브랜치>`, `gh pr create`로 PR을 열고, `gh pr merge --rebase --delete-branch`로 합쳐서 기록을 한 줄로 둔다. 그다음 `git switch main && git pull --ff-only`, `git branch -d <브랜치>`로 정리한다.
- PR 본문은 `.github/pull_request_template.md`를 따른다. 화면 파일(`src/app/`, `src/features/`, `src/shared/ui|theme|i18n/`, `assets/`, `app.json`. 테스트 파일은 빼고)을 바꾼 PR은 "시뮬레이터 화면"에 시뮬레이터 사진이나 영상을 넣는다. 다크 모드 사진도 함께 넣는다(다크에서 깨지는 화면은 라이트 사진으로는 보이지 않는다). 없으면 "PR 화면 확인" 체크(`.github/workflows/pr-media.yml`)가 실패한다. 화면이 바뀌지 않는 PR은 `no-ui` 라벨을, 라이트로 고정된 가입 흐름(스플래시, 로그인, 약관, 가입 프로필 등록과 그 시트)만 바꾼 PR은 `light-only` 라벨을 붙인다.
  - 사진과 영상은 내 시뮬레이터에서 만든다(`xcrun simctl io <내 기기 이름 또는 UDID> screenshot <파일>.png`, 영상은 `recordVideo <파일>.mp4`). 시뮬레이터가 여러 대 켜져 있으니 `booted`를 쓰지 않는다.
  - 다크 모드 사진은 `xcrun simctl ui <내 기기> appearance dark`로 바꿔 찍고, 다 찍으면 `appearance light`로 되돌린다. 바꾼 화면마다 라이트와 다크를 한 장씩 둔다.
  - `gh`와 GitHub API로는 PR 본문에 파일을 올릴 수 없다. 웹에 올려야 생기는 `github.com/user-attachments/` 주소만 비공개 저장소 권한을 따르고(로그인하지 않으면 404), 영상도 본문에서 재생되고, git 기록에 남지 않는다. 그래서 Claude in Chrome(사용자의 크롬)으로 올린다. 웹 화면에서는 파일 올리기만 하고, 본문 글은 `gh`로 쓴다.
    1. `gh pr create`로 PR을 연다.
    2. 크롬 새 탭에서 PR을 열고 본문의 편집(연필) 버튼을 누른다.
    3. GitHub 편집기는 파일 선택 칸을 숨겨 두어 `file_upload`로 바로 넣을 수 없다. `javascript_tool`로 페이지에 임시 `<input type="file">`을 만들고 `file_upload`로 파일을 넣은 뒤, 그 파일을 `DataTransfer`에 담아 본문 편집 칸(`textarea`)에 `paste` 이벤트로 보낸다. 몇 초 뒤 칸 끝에 `<img ... src="https://github.com/user-attachments/assets/...">`가 붙는다. 한 번에 10MB까지다.
    4. Save를 누른다. Cancel은 확인 창을 띄워 크롬 조작이 멈추니 누르지 않는다.
    5. `gh pr view <번호> --json body`로 주소를 읽고, 본문의 "시뮬레이터 화면" 칸에 옮겨 `gh api -X PATCH repos/oTAETAEo/tooplay-front/pulls/<번호> -F body=@<파일>`로 고친다. `gh pr edit`는 Projects(classic) 오류로 실패한다.
  - 사진은 한눈에 비교할 수 있게 모두 같은 크기로 나란히 둔다. 올릴 때 GitHub가 붙이는 `<img>`는 원본 크기(`width="1206" height="2622"`)라 한 장이 화면을 다 덮으니, 옮길 때 `width="240"`으로 바꾸고 `height`는 지운다(남기면 사진이 찌그러진다). 표 한 줄에 세 장까지, 머리 칸에 무엇을 찍었는지 쓴다. 바꾸기 전과 후는 같은 줄의 "전", "후" 칸에 둔다. 다크 모드 사진은 머리 칸에 "(다크)"를 쓴다. 마크다운 이미지(`![]()`)는 크기를 정할 수 없으니 쓰지 않는다. 영상 주소는 표 아래 따로 한 줄에 둔다.

    ```md
    | 홈 (전)                                                                                    | 홈 (후)                                        | 홈 (후, 다크)                                       |
    | ------------------------------------------------------------------------------------------ | ---------------------------------------------- | --------------------------------------------------- |
    | <img width="240" alt="home-before" src="https://github.com/user-attachments/assets/..." /> | <img width="240" alt="home-after" src="..." /> | <img width="240" alt="home-after-dark" src="..." /> |
    ```

  - "PR 화면 확인" 체크는 `width`가 없거나 300보다 큰 `<img>`, `height`가 남은 `<img>`, 마크다운 이미지가 있으면 실패한다. 화면 파일을 바꿨는데 표 머리 칸, `<img>`의 `alt`, 영상 주소가 있는 줄 어디에도 "다크"(또는 dark)가 없어도 실패한다(`light-only` 라벨이면 건너뛴다). 글자만 보니 사진이 정말 다크로 찍혔는지는 직접 확인한다.
  - 크롬 확장 프로그램이 연결되지 않았거나 클라우드 세션이면, 파일을 사용자에게 보내고 PR 본문에 끌어다 놓아 달라고 한다. 사진을 저장소에 커밋하거나 외부 이미지 호스팅에 올리지 않는다.
  - 비공개 저장소의 GitHub Free에서는 체크로 머지를 막을 수 없다. "PR 화면 확인"이 실패한 PR은 머지하지 않는다.
- 여러 작업을 동시에 하면 브랜치마다 `git worktree`로 폴더를 따로 둔다. 같은 파일(`app/_layout.tsx`, `shared/ui/index.ts` 등)을 크게 고치는 작업은 하나를 먼저 머지한 뒤 시작한다.

## 구조를 바꿀 때

폴더 구조, 의존 규칙, 상태 관리 도구처럼 되돌리기 어려운 결정을 바꾸거나 새로 정하면, `docs/adr/`에 다음 번호로 ADR을 추가한다.
