# ADR-0004: 프론트 공통 도구와 기능 폴더 규칙

**상태:** Accepted
**날짜:** 2026-12-11
**결정자:** 프로젝트 오너
**관련:** [ADR-0001](0001-frontend-architecture.md) 폴더와 의존 방향, [ADR-0002](0002-api-and-auth-tokens.md) API와 토큰, [ADR-0003](0003-app-identity-and-backend-contract.md) 백엔드 계약

## 배경 (Context)

화면이 늘어나기 전에, 모든 기능이 같은 방식으로 데이터를 가져오고, 상태를 두고, 폼을 다루고, 로딩과 에러를 보여주도록 공통 도구를 정해 둔다. 이 결정이 없으면 화면마다 다른 방식이 생기고, 나중에 맞추는 비용이 크다.

이 앱의 특성은 다음과 같다.

- 데이터 대부분이 서버에 있다(피드, 숏, 프로필, 알림). 앱 자체 상태는 로그인 세션 정도다.
- 목록은 대부분 커서 방식 무한 스크롤이다(ADR-0003).
- 피드에 이미지와 영상이 많다.
- 입력 폼은 회원가입, 프로필 수정, 댓글, 신고 정도로 많지 않다.
- iOS와 Android만 만든다. 웹 버전은 만들지 않는다.

## 결정 (Decision)

### 도구

| 영역            | 선택                                                              | 이유                                                                                                                                                                                                                               |
| --------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 서버 데이터     | **TanStack Query**                                                | 로딩·에러·캐시·재시도·새로고침을 직접 짜지 않는다. 커서 목록은 `useInfiniteQuery`의 `getNextPageParam: (last) => last.hasNext ? last.nextCursor : undefined`로 그대로 맞는다                                                       |
| 앱 전역 상태    | **Zustand** (로그인 세션만)                                       | 서버 데이터는 TanStack Query가 갖는다. 전역에 둘 것은 세션 정도라 Redux는 과하다. 토큰 자체는 ADR-0002대로 `token-store`가 갖고, Zustand에는 "로그인됨·안 됨·확인 중"과 사용자 요약만 둔다                                         |
| 이미지          | **expo-image** (이미 설치됨)                                      | 디스크·메모리 캐시, 흐림 미리보기(placeholder), 전환 효과를 기본 제공한다. 피드처럼 이미지가 많은 화면에 맞다. 로컬 에셋(로고 등)은 지금처럼 RN `Image`도 괜찮다                                                                   |
| 아이콘          | **Material Symbols**(Outlined, Apache 2.0) + **react-native-svg** | 시안 아이콘이 Material Symbols와 같다(2026-12-11 약관 화면에서 확인). 필요한 아이콘의 SVG 경로만 `shared/ui/icon.tsx`에 옮겨 `<Icon name size color>`로 쓴다. 색을 테마로 바꿀 수 있고, 아이콘 폰트처럼 수천 개를 앱에 넣지 않는다 |
| 폼              | **react-hook-form + zod**                                         | 입력마다 다시 그리지 않아 가볍다. 검증 규칙을 zod 스키마 하나에 둔다. 서버 필드 에러(`G002`의 `field`)를 `setError`로 같은 칸에 표시한다                                                                                           |
| 날짜 표시       | **`Intl`** (추가 라이브러리 없음)                                 | 날짜·시각은 `Intl.DateTimeFormat`을 쓴다. Hermes에는 `Intl.RelativeTimeFormat`이 **없어서**(2026-12-11 시뮬레이터 확인) "3분 전"은 문구 파일(`common.time`)로 만든다. 모두 `shared/lib/date.ts`에 모은다                           |
| 단위 테스트     | **jest-expo + React Native Testing Library**                      | Expo 공식 조합이다. 상태 훅, API 응답 처리, 폼 검증부터 테스트한다                                                                                                                                                                 |
| E2E·인수 테스트 | **Maestro**                                                       | YAML로 시나리오를 쓰고 시뮬레이터에서 돌린다. 로그인 후 피드 보기 같은 핵심 흐름을 자동으로 확인한다                                                                                                                               |
| API 타입        | **openapi-typescript** (조건부)                                   | 테스트 서버에서 `/v3/api-docs`가 열리면 쓴다(ADR-0003 확인 항목 5). 안 열리면 `features/<기능>/types.ts`에 손으로 쓴다                                                                                                             |

패키지는 각 도구를 처음 쓰는 작업에서 `npx expo install`로 추가한다. 미리 설치하지 않는다.

### 기능 폴더 안의 파일 규칙

ADR-0001의 `features/<기능>/` 안을 아래처럼 통일한다. 파일 이름은 kebab-case, export는 named export(라우트 파일의 `default export`만 예외)다.

```
features/post/
  post-detail-screen.tsx   화면. 훅을 부르고 그린다. fetch, 토큰, 껍데기 처리를 하지 않는다
  components/              이 기능에서만 쓰는 조각 컴포넌트
  api.ts                   백엔드 호출 함수. shared/api의 api.get/post만 쓴다
  queries.ts               TanStack Query 훅(usePostDetail 등)과 쿼리 키
  types.ts                 이 기능의 응답·요청 타입, enum 문자열 유니온
  schemas.ts               (폼이 있으면) zod 스키마
```

- 쿼리 키는 `[기능, 대상, 조건]` 배열로 `queries.ts` 안에서만 만든다. 예: `['post', 'detail', postId]`. 다른 곳에서 키 문자열을 직접 쓰지 않는다.
- 데이터를 바꾸는 요청(좋아요, 댓글 등)은 `useMutation`으로 만들고, 성공하면 관련 쿼리를 무효화한다. 즉시 반영이 필요한 곳(좋아요)만 낙관적 업데이트를 쓴다.

### 공통 화면 상태 (`shared/ui`)

모든 화면이 같은 모양으로 상태를 보여주도록 공용 컴포넌트를 만든다.

| 컴포넌트      | 용도                                                        |
| ------------- | ----------------------------------------------------------- |
| `LoadingView` | 처음 불러오는 중                                            |
| `ErrorView`   | 불러오기 실패. 서버 `message`와 "다시 시도" 버튼(`refetch`) |
| `EmptyView`   | 목록이 비었을 때. 제목, 한 줄 설명, 선택적 버튼             |
| `Toast`       | 좋아요 실패처럼 화면을 바꾸지 않는 짧은 알림                |

모양은 Figma 시안이 나오면 맞춘다. 그 전에는 토큰만 쓴 단순한 형태로 둔다.

### 환경 설정

| 환경                | API 주소                                    | 빌드                    |
| ------------------- | ------------------------------------------- | ----------------------- |
| 개발                | `https://api-dev.tooplay.app` (테스트 서버) | 개발 빌드(ADR-0006)     |
| 미리보기(내부 배포) | `https://api-dev.tooplay.app`               | EAS `preview` 프로필    |
| 운영                | `https://api.tooplay.app`                   | EAS `production` 프로필 |

- 주소는 `EXPO_PUBLIC_API_URL` 하나로 받는다. 개발은 `.env`, EAS 빌드는 프로필별 환경 변수로 넣는다.
- 로컬 백엔드(`localhost`)는 백엔드를 고치며 같이 확인할 때만 쓴다. Android 에뮬레이터는 `10.0.2.2`다.

### 템플릿 정리 (웹을 만들지 않으므로)

`src`에서 쓰지 않고 앞으로도 쓸 계획이 없는 템플릿 의존성을 지운다: `react-native-web`, `react-dom`, `@expo/ui`, `expo-symbols`, `expo-device`. `package.json`의 `web` 스크립트와 `app.json`의 `web` 설정도 지운다. `expo-glass-effect`는 Expo Router가 직접 의존하는 패키지라 남긴다(2026-12-11 확인).

남기는 것: `expo-image`(이미지), `expo-linking`·`expo-web-browser`(딥링크, 외부 연동), `expo-constants`·`expo-system-ui`(라우터와 시스템 UI), `react-native-gesture-handler`·`react-native-reanimated`(화면 전환과 제스처).

## 검토한 선택지 (Options Considered)

| 영역        | 선택하지 않은 것           | 이유                                                                                                   |
| ----------- | -------------------------- | ------------------------------------------------------------------------------------------------------ |
| 서버 데이터 | `useEffect` + `fetch` 직접 | 로딩·에러·캐시·중복 요청 처리를 화면마다 다시 짜게 된다                                                |
| 서버 데이터 | SWR                        | 기능은 비슷하지만 무한 스크롤, mutation, 낙관적 업데이트가 TanStack Query 쪽이 더 갖춰져 있다          |
| 전역 상태   | Redux Toolkit              | 전역 상태가 세션뿐이라 보일러플레이트가 이득보다 크다                                                  |
| 전역 상태   | React Context만            | 세션이 바뀔 때 하위 전체가 다시 그려진다. 지금은 문제없지만 Zustand가 비용이 거의 같아서 처음부터 쓴다 |
| 폼          | Formik                     | 입력할 때마다 다시 그려져 무겁고, 유지보수가 느리다                                                    |
| 날짜        | dayjs, date-fns            | 지금 필요한 기능은 `Intl`로 충분하다. 의존성을 늘리지 않는다                                           |
| E2E         | Detox                      | 설정이 무겁고 네이티브 빌드에 묶인다. Maestro가 가볍다                                                 |

## 결과 (Consequences)

- 쉬워지는 것: 새 화면은 `api.ts` → `queries.ts` → 화면 순서로 만들면 된다. 로딩·에러·빈 화면이 앱 전체에서 같다.
- 어려워지는 것: TanStack Query의 캐시 개념(쿼리 키, 무효화)을 알아야 한다.
- 다시 볼 것: 오프라인 지원이 필요해지면 TanStack Query 저장(persist) 플러그인을 검토한다.

## 아직 정하지 않은 것 (프로젝트 오너가 정함)

- ~~다크 모드, 다국어~~ → [ADR-0005](0005-dark-mode-and-i18n.md)에서 결정.
- 화면 목록과 탭 구조. Figma 기준으로 받는다.
- 색과 글자 크기 토큰의 Figma 값(ADR-0001 후속 작업 1, 2).

## 후속 작업 (Action Items)

1. [x] 템플릿 의존성 정리(위 목록)와 `web` 설정 삭제, 이후 `npx expo-doctor` 통과 확인
2. [x] TanStack Query 설치, `QueryClientProvider`를 `app/_layout.tsx`에 추가
3. [x] Zustand 세션 스토어 추가(ADR-0002 후속 작업과 함께)
4. [x] `shared/ui`에 `LoadingView`, `ErrorView`, `EmptyView`, `Toast` 추가
5. [x] `shared/lib/date.ts`에 날짜 표시 함수 추가
6. [ ] ~~jest-expo 설정과 `npm test` 스크립트 추가~~(완료). React Native Testing Library 설치(완료, v14는 `await render`). Maestro 첫 시나리오(앱 실행 → 로그인 화면)
7. [ ] ~~`.env.example`의 기본 주소를 테스트 서버로 변경~~(완료), EAS 프로필별 `EXPO_PUBLIC_API_URL` 설정
