# ADR-0006: 소셜 로그인은 기기 로그인 창으로, 개발은 Expo Go 대신 개발 빌드로

**상태:** Accepted
**날짜:** 2026-12-11
**결정자:** 프로젝트 오너
**관련:** [ADR-0002](0002-api-and-auth-tokens.md) 토큰, [ADR-0003](0003-app-identity-and-backend-contract.md) 앱 식별자, [ADR-0004](0004-frontend-libraries-and-conventions.md) 공통 도구

## 배경 (Context)

- 백엔드 `POST /api/v1/auth/social/login`은 `{ provider: GOOGLE | APPLE, accessToken }`을 받는다(2026-12-11, develop `b1c0d09e` 기준).
  - Google: Google 액세스 토큰. 서버가 tokeninfo로 `aud`(없으면 `azp`)가 허용 목록(`google.allowed-client-ids`)에 있는지 확인하고, 없으면 거부한다(`enforce-audience: true`).
  - Apple: Apple identity token(JWT). 서버가 `aud`가 `com.tooplay.front`인지 확인한다.
- 신규 회원이면 `isNewUser: true`와 `userId`, `signupTempToken`, `email`이 온다. 약관 동의(`POST /api/v1/terms/agreements`)와 가입 완료(`POST /api/v1/auth/signup/complete`)를 이 가입 토큰으로 한다.
- Expo Go에서는 두 로그인 모두 쓸 수 없다. Google 로그인 라이브러리는 Expo Go에 없는 네이티브 모듈이고, Apple 로그인은 Expo Go의 Bundle ID로 토큰이 나와 서버가 거부한다.

## 결정 (Decision)

1. **로그인 라이브러리**
   - Google: `@react-native-google-signin/google-signin`(무료 "original" API). `GoogleSignin.signIn()` 뒤 `getTokens().accessToken`을 보낸다. iOS는 백엔드 허용 목록의 iOS 클라이언트 ID를 `iosClientId`로 쓰고, app.json `iosUrlScheme`에 그 역방향 ID를 넣는다. Firebase 설정 파일은 쓰지 않는다.
   - Apple: `expo-apple-authentication`. 이메일만 요청하고 `identityToken`을 `accessToken` 자리에 보낸다. iOS에서만 버튼을 보인다.
2. **개발 빌드**: `npx expo run:ios`로 만든 디버그 빌드에서 개발한다. Expo Go는 더 쓰지 않는다. `ios/`, `android/`는 app.json에서 만들어지므로(CNG) 커밋하지 않는다(`.gitignore`).
   - `expo-dev-client`(개발 서버를 고르는 화면)는 지금 넣지 않는다. 2026-12-11 기준 `expo-dev-launcher` 58.1.0(과 58.0.21)이 Xcode 27.0(iOS 27.0 SDK)에서 빌드되지 않는다(`axisBehavior`는 iOS 27.1 SDK에 있는데 컴파일러 버전만 보고 쓴다). 디버그 빌드도 개발 서버(`localhost:8081`)에서 코드를 받으므로 시뮬레이터 개발에는 지장이 없다. Xcode 27.1로 올리거나 Expo가 고치면 다시 넣는다. → 2026-12-12 Xcode 27.2로 올려 넣었다([ADR-0011](0011-dev-client-and-tunnel.md)).
   - CocoaPods는 UTF-8 로케일이 필요하다. 터미널이 UTF-8이 아니면 `export LANG=en_US.UTF-8` 뒤에 빌드한다.
3. **가입 중 정보**: 신규 회원의 `userId`, `signupTempToken`, `email`은 세션 스토어(`signup`)의 메모리에만 둔다. 바꾸는 것은 `token-store.ts`만 한다. 라우트 파일이 읽어 약관 화면과 프로필 등록 화면에 props로 넘긴다(기능끼리 import하지 않기 위해서다). 가입을 마치거나 로그아웃하면 지운다.

## 검토한 다른 방법

| 방법                                  | 장점                                                             | 단점                                                                                                  |
| ------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **기기 로그인 창 + 개발 빌드 (선택)** | 출시된 앱과 같은 클라이언트 ID, 같은 토큰 종류. 백엔드 변경 없음 | Expo Go를 못 쓰고, 네이티브 설정을 바꾸면 다시 빌드해야 한다                                          |
| `expo-auth-session` 웹 로그인         | Expo Go에서도 동작                                               | Google 웹 클라이언트로 토큰이 나와 사용자 경험이 다르고, Apple은 Services ID와 백엔드 변경이 필요하다 |
| Firebase Auth                         | 여러 제공자를 한 번에                                            | 백엔드가 Firebase 토큰을 받지 않는다. 서버를 바꿔야 한다                                              |

## 결과 (Consequences)

- 쉬워지는 것: 출시된 앱과 같은 방식이라 백엔드를 바꾸지 않고 실제 가입, 로그인을 테스트 서버에서 해 볼 수 있다.
- 어려워지는 것: 네이티브 라이브러리를 넣거나 app.json을 바꾸면 `npx expo run:ios`로 다시 빌드해야 한다. 개발 서버는 `npx expo start`로 띄우고, 앱은 시뮬레이터에 설치된 빌드를 연다.
- 다시 볼 것:
  - **Android Google 로그인**: 개발 빌드는 이 Mac의 디버그 키로 서명된다. 그 SHA-1이 Google Cloud 프로젝트 `too-play-b5b03`에 Android 클라이언트(`com.tooplay.app`)로 등록돼 있어야 한다. 확인 전에는 Android에서 Google 로그인이 실패할 수 있다.
  - **리프레시 토큰**: ADR-0002의 백엔드 변경(앱에 본문으로 리프레시 토큰 주기)이 배포되기 전에는 로그인해도 리프레시 토큰을 저장하지 못한다. 앱을 다시 켜면 다시 로그인해야 한다.
  - **Android Apple 로그인**: 지금은 iOS에서만 보인다. Android에서 필요하면 웹 방식(Services ID)과 백엔드 변경이 필요하다.
