# ADR-0011: 개발 빌드에 expo-dev-client를 넣고, 실기기는 터널로도 붙는다

**상태:** Accepted
**날짜:** 2026-12-12
**결정자:** 프로젝트 오너
**관련:** [ADR-0006](0006-social-login-and-development-build.md) 개발 빌드

## 배경 (Context)

- 실기기 개발 빌드는 빌드할 때 박힌 맥 IP와 포트(`ip.txt`, Info.plist `RCTMetroPort`)로 개발 서버를 찾는다. Expo(`ExpoReactNativeFactory.adoptInfoPlistMetroPort`)가 앱을 켤 때마다 번들 주소를 이 값으로 되돌려서, 앱 안에서 주소를 바꿀 방법이 없다.
- 그래서 폰과 맥이 서로 닿는 네트워크(같은 공유기, 또는 폰 핫스팟)가 있어야 실기기로 확인할 수 있었다. 학교, 카페, 회사 와이파이는 기기끼리의 연결을 막는 경우가 많다.
- `npx expo start --tunnel`은 개발 서버를 공개 주소(SDK 58은 `https://….on.expo.app`)로 연다. 폰은 인터넷만 되면 붙을 수 있지만, 위의 이유로 dev-client가 없는 앱은 이 주소를 열 수 없다(또 터널은 https만 받는데 RN 번들 주소는 http다).
- ADR-0006에서 dev-client를 미룬 이유(`expo-dev-launcher`가 Xcode 27.0에서 빌드되지 않음)는 Xcode 27.2(iOS 27.2 SDK)로 올려 풀렸다. launcher 58.1.1도 `compiler(>=6.4)`만 보고 iOS 27.1 SDK의 `axisBehavior`를 쓰므로 Xcode 27.0에서는 여전히 실패한다.

## 결정 (Decision)

1. `expo-dev-client`를 넣는다. app.json 설정:
   - `toolsButton: false`: 떠 있는 도구 버튼을 숨긴다. 시뮬레이터 사진을 시안과 비교할 때 가리지 않게 하려는 것이다. 개발 메뉴는 흔들기(시뮬레이터는 Ctrl+Cmd+Z)로 연다.
   - `skipOnboarding: true`, `showMenuAtLaunch: false`: 켤 때마다 개발 메뉴 안내가 뜨지 않게 한다.
   - `launchMode`는 기본값(`most-recent`)이다. 마지막으로 연 서버를 다시 열고, 닿지 않으면 서버 고르는 화면을 보인다.
2. 실기기는 두 방법 중 하나로 붙는다.
   - 같은 네트워크: 메인 체크아웃에서 `npx expo start`(8081), 터미널 QR을 폰 카메라로 찍는다.
   - 네트워크가 없거나 막혀 있을 때: `npx expo start --tunnel`, 같은 방법으로 QR을 찍는다. 느리고 주소가 공개되니 필요할 때만 쓴다.
3. `npm run dev:sim`은 앱을 복사해 `RCTMetroPort`를 고치고 다시 서명하던 방식을 버린다. 개발 빌드를 그대로 설치하고, 실행 인자 `--initialUrl http://localhost:<포트>`(expo-dev-launcher가 읽는다)로 켜서 이 worktree의 서버에 붙인다. 딥링크(`simctl openurl`)는 시뮬레이터마다 처음 한 번 'tooplay-front에서 열겠습니까?' 확인 창을 띄워 스크립트가 멈추므로 쓰지 않는다. 시뮬레이터가 worktree마다 따로라서, 그 뒤에 앱을 그냥 켜도(`most-recent`) 이 worktree의 서버를 연다.

## 검토한 다른 방법

| 방법                               | 장점                                  | 단점                                                                    |
| ---------------------------------- | ------------------------------------- | ----------------------------------------------------------------------- |
| **expo-dev-client + 터널 (선택)**  | 인터넷만 되면 어디서든 붙고 핫 리로드 | 켤 때 서버 고르는 화면이 한 번 끼고, 터널은 LAN보다 느리다              |
| Release 빌드를 USB로 설치          | 네트워크도 서버도 필요 없다           | 핫 리로드가 없고, 코드를 바꿀 때마다 다시 빌드. 개발 자동 로그인도 없다 |
| 폰 핫스팟 / 같은 공유기 (지금까지) | 설정이 필요 없다                      | 그런 네트워크가 있어야 하고, 네트워크가 바뀌면 다시 빌드해야 한다       |
| patch-package로 launcher를 고침    | Xcode를 올리지 않아도 된다            | 패치와 postinstall을 관리해야 한다. Xcode를 올려 필요 없어졌다          |

## 결과 (Consequences)

- 쉬워지는 것: 실기기를 핫스팟 없이 확인한다. 맥 IP가 바뀌어도 다시 빌드하지 않는다(QR만 다시 찍는다).
- 어려워지는 것: 개발 빌드를 이 변경 뒤로 다시 만들어야 한다(시뮬레이터와 실기기 모두). dev-client가 없는 예전 빌드는 `dev:sim`이 거절한다.
- 다시 볼 것: Android 실기기는 아직 확인하지 않았다. 같은 방식(QR, 터널)으로 붙는다.
