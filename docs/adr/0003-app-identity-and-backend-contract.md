# ADR-0003: 출시된 앱을 교체하는 새 버전 — 앱 정체성과 백엔드 계약

**상태:** Accepted
**날짜:** 2026-12-11
**결정자:** 프로젝트 오너
**관련:** [ADR-0001](0001-frontend-architecture.md), [ADR-0002](0002-api-and-auth-tokens.md)

## 배경 (Context)

tooplay-front는 새 프로젝트지만, 스토어에 이미 출시된 tooplay 앱을 **교체하는 새 버전**이다. 같은 스토어 항목으로 업데이트돼서 기존 사용자에게 설치된다.

운영 중인 백엔드에는 출시된 앱의 정체성이 들어가 있다(2026-12-11 백엔드 설정 기준).

| 항목           | 백엔드에 들어 있는 값                                                                              | 쓰이는 곳                                                                  |
| -------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| iOS 앱 ID      | `7D9ZR92FQ6.com.tooplay.front` (팀 ID + Bundle ID)                                                 | 공유 링크로 앱 열기(`apple-app-site-association`), Apple 로그인 `aud` 검증 |
| Android 패키지 | `com.tooplay.app` + 서명 인증서 SHA-256                                                            | 공유 링크로 앱 열기(`assetlinks.json`)                                     |
| 딥링크 스킴    | `tooplay://post`, `tooplay://garmin/connect`                                                       | 게시글 열기, Garmin 연결 후 앱으로 돌아오기                                |
| 공유 링크      | 운영 `https://api.tooplay.app/link/post/{id}`, 테스트 `https://api-dev.tooplay.app/link/post/{id}` | 게시글 공유                                                                |
| 푸시           | Firebase Admin SDK로 FCM 발송, 앱은 `PATCH /api/v1/users/fcm-token`으로 토큰 등록                  | 알림                                                                       |

## 결정 (Decision)

### 1. 앱 정체성은 출시된 앱과 똑같이 맞춘다

| 항목             | 값                                                                                                               | 상태                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| iOS Bundle ID    | `com.tooplay.front`                                                                                              | `app.json` 반영                                         |
| Android 패키지   | `com.tooplay.app`                                                                                                | `app.json` 반영                                         |
| 딥링크 스킴      | `tooplay`                                                                                                        | `app.json` 반영 (템플릿 기본값 `tooplayfront`에서 변경) |
| 버전             | 출시된 앱보다 높아야 한다(iOS `buildNumber`, Android `versionCode`)                                              | 출시된 앱 값 확인 후 반영                               |
| 서명             | Android는 출시된 앱과 같은 업로드 키(Play 앱 서명), iOS는 팀 `7D9ZR92FQ6`                                        | EAS 자격 증명 설정 시                                   |
| 앱 이름(홈 화면) | 출시된 앱과 같게                                                                                                 | 확인 후 `app.json`의 `name` 변경                        |
| 공유 링크        | iOS `associatedDomains: applinks:api.tooplay.app`, Android `intentFilters`(autoVerify)                           | 공유 링크 기능 구현 시                                  |
| Apple 로그인     | `ios.usesAppleSignIn: true`                                                                                      | Apple 로그인 구현 시                                    |
| 푸시             | Firebase 설정 파일(`GoogleService-Info.plist`, `google-services.json`)은 출시된 앱의 Firebase 프로젝트 것을 쓴다 | 푸시 구현 시                                            |

이유: 값이 하나라도 다르면 스토어에서 "업데이트"가 아니라 "다른 앱"이 된다. 그러면 공유 링크, Apple 로그인, 푸시가 깨진다. 백엔드를 고치지 않고 이어 가려면 앱이 맞춰야 한다.

### 2. 프론트는 백엔드의 현재 계약을 그대로 따른다

백엔드를 바꾸지 않는다(리프레시 토큰은 예외, ADR-0002). 프론트가 맞춘다.

| 항목          | 백엔드 계약                                                                                                                                                                                          | 프론트 규칙                                                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 응답·에러     | `{ result, code, message, data, timestamp }`, 필드 에러는 `G002` + `data` 배열                                                                                                                       | ADR-0002대로 `shared/api/client`에서 처리                                                                                                                         |
| 날짜          | 응답 날짜는 대부분 `Instant`(UTC, ISO-8601 `...Z`). `LocalDate`는 날짜만(`2026-12-11`)                                                                                                               | 받은 문자열을 그대로 두고, 화면에 보여줄 때만 기기 시간대로 바꾼다. `ApiResponse.timestamp`(시간대 없음)는 쓰지 않는다                                            |
| 커서 목록     | `?cursor=&size=20`, 응답 `{ <목록>, nextCursor, hasNext }`. 커서 타입이 API마다 문자열·숫자로 다르다                                                                                                 | 커서는 내용을 해석하지 않는 값으로 다룬다. 받은 `nextCursor`를 그대로 다음 요청에 넣는다. `hasNext`가 `false`면 멈춘다                                            |
| 페이지 목록   | 알림만 `?page=0&size=`                                                                                                                                                                               | 알림 API 파일에서만 따로 처리한다                                                                                                                                 |
| API 버전      | 홈(`/api/v2/post/home`)과 내 글 목록(`/api/v2/my/post/simple`)은 v2가 있다                                                                                                                           | v2가 있는 API는 v2를 쓴다                                                                                                                                         |
| enum          | 대문자 문자열(`GOOGLE`, `APPLE`, `ALL` 등)                                                                                                                                                           | 문자열 유니온 타입으로 정의한다                                                                                                                                   |
| 미디어 업로드 | `POST .../presigned-upload-url`로 업로드 주소를 받고(최대 4개, `slotId`로 구분), 앱이 S3에 직접 `PUT`한다. 게시글 미디어는 `GET /post/{id}/processing-status`를 `pollAfterSeconds` 간격으로 확인한다 | 업로드와 상태 확인을 `shared/api`의 공용 모듈 하나로 만든다. 업로드 `PUT`은 공통 클라이언트를 거치지 않는 유일한 요청이다(S3 주소라서 인증 헤더를 붙이면 안 된다) |
| 실시간        | WebSocket STOMP `/ws`, 구독 `/topic`, `/notification`                                                                                                                                                | 알림 기능을 만들 때 연결한다                                                                                                                                      |
| 외부 연동     | Terra는 위젯 세션 URL, Garmin은 OAuth 후 `tooplay://garmin/connect`로 복귀                                                                                                                           | `expo-web-browser`의 인증 세션으로 열고, 스킴으로 돌아온 결과를 받는다                                                                                            |
| 에러 문구     | 서버 `message`는 한국어 문장                                                                                                                                                                         | 기본은 서버 `message`를 보여준다. 화면 흐름이 바뀌는 코드(`A004` 등)만 코드로 분기한다                                                                            |

## 검토한 선택지

- **별도 앱으로 출시:** 백엔드에 새 앱 ID, 패키지, 스킴을 추가해야 하고, 기존 사용자가 새 앱을 다시 설치해야 한다. 교체가 목표라 제외했다.
- **새 정체성 + 백엔드 설정 변경:** 출시된 앱이 깨진다. 제외했다.

## 결과 (Consequences)

- 쉬워지는 것: 출시된 앱의 공유 링크, 로그인, 푸시 설정을 그대로 이어받는다. 백엔드 수정이 최소다.
- 어려워지는 것: 출시된 앱의 서명 키, Firebase 설정, 버전 번호를 손에 넣어야 출시 빌드를 만들 수 있다.
- 사용자 영향: 출시된 앱의 리프레시 토큰은 쿠키 안에 있어 새 앱이 읽을 수 없다. 업데이트 후 첫 실행에서 한 번 다시 로그인하게 된다(ADR-0002).

## 확인이 필요한 것 (출시된 앱 쪽)

1. [ ] 출시된 앱의 현재 버전, iOS `buildNumber`, Android `versionCode`
2. [ ] 홈 화면 앱 이름
3. [ ] Android 업로드 키와 Play 앱 서명 여부, iOS 배포 인증서를 EAS에서 쓸 수 있는지
4. [ ] Firebase 설정 파일과, 출시된 앱이 FCM 토큰을 받는 방법(iOS에서 FCM 토큰을 받으려면 Firebase SDK, `@react-native-firebase/messaging`이 필요하다)
5. [ ] 테스트 서버에서 API 명세(`/v3/api-docs`)를 열 수 있는지. 열 수 있으면 `openapi-typescript`로 API 타입을 자동 생성한다

## 후속 작업

1. [ ] 위 확인 항목을 반영해 `app.json`의 `name`, `buildNumber`, `versionCode` 설정
2. [ ] 공유 링크, Apple 로그인, 푸시는 각 기능을 만들 때 위 표의 설정을 추가
