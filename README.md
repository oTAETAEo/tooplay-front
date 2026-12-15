# tooplay-front

Expo(SDK 58 / React Native) 기반 모바일 앱입니다. iOS와 Android를 함께 지원합니다.

## 사전 요구 사항

- **Node.js**: `22.13` 이상 (권장: Node `24`)
- **iOS**: macOS, **Xcode `27.1` 이상** (`expo-dev-launcher` 빌드 호환), CocoaPods
- **Android**: Android Studio 및 Android SDK

> **주의 (Expo Go 미지원)**
> 소셜 로그인, Mapbox, Skia, React Native Firebase 등 네이티브 모듈을 사용하므로 **Expo Go에서는 실행할 수 없습니다.** 개발 빌드(`expo-dev-client`)로 실행해야 합니다.
> `ios/`, `android/` 디렉터리는 `app.json`에서 자동 생성(CNG)되므로 git에 포함되지 않습니다.

## 실행 방법

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경 변수 설정

```bash
cp .env.example .env
```

`.env` 파일에 필요한 값을 채웁니다. (`.env`는 git에 올라가지 않습니다.)

| 변수명                          | 필수 | 설명                                                                                                                             |
| ------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`           | 필수 | 백엔드 API 주소 (테스트 서버: `https://api-dev.tooplay.app`, 로컬: iOS `http://localhost:8080` / Android `http://10.0.2.2:8080`) |
| `EXPO_PUBLIC_DEV_USER_ID`       | 선택 | 개발 빌드 자동 로그인용 회원 ID. 설정 시 소셜 로그인 없이 개발 서버 임시 토큰으로 로그인됨 (비워 두면 로그인 화면 표시)          |
| `EXPO_PUBLIC_MAPBOX_TOKEN`      | 선택 | Mapbox 공개 토큰(`pk.`). 비워 두면 피드/상세 지도가 표시되지 않음 (`sk.` 비밀 토큰 입력 금지)                                    |
| `EXPO_PUBLIC_MAPBOX_STYLE`      | 선택 | 라이트 모드 Mapbox 스타일 URI (기본값: `mapbox/streets-v12`)                                                                     |
| `EXPO_PUBLIC_MAPBOX_STYLE_DARK` | 선택 | 다크 모드 Mapbox 스타일 URI (기본값: `mapbox/dark-v11`)                                                                          |

### 3. 개발 빌드 및 앱 실행 (최초 1회)

최초 실행 시 또는 네이티브 패키지 추가·`app.json`/`app.config.ts` 변경 시에는 네이티브 빌드가 필요합니다.

```bash
# iOS 시뮬레이터 (CocoaPods UTF-8 로케일 요구로 LANG 지정 권장)
LANG=en_US.UTF-8 npm run ios

# Android 에뮬레이터
npm run android
```

- Firebase 설정 파일(`firebase/tooplay/`)은 저장소에 포함되어 있어 기본 개발 빌드에 자동 반영됩니다.
- Android 실기기/에뮬레이터에서 Google 로그인을 테스트하려면 로컬 디버그 키의 SHA-1이 Google Cloud 프로젝트에 등록되어 있어야 합니다.

### 4. 개발 서버 실행 (개발 빌드 설치 이후)

개발 빌드가 이미 설치되어 있다면 Metro 개발 서버만 띄워 작업할 수 있습니다.

```bash
npm start
```

- **실기기 연결**: 개발 빌드가 설치된 기기에서 터미널에 표시되는 QR 코드를 카메라로 스캔해 연결합니다.
- **같은 와이파이가 아닐 때 (터널)**:

  ```bash
  npx expo start --tunnel
  ```

  인터넷만 연결되어 있으면 접속할 수 있지만 LAN보다 느립니다.

- **이미지(`@2x`, `@3x`) 추가 후 반영되지 않을 때**:

  ```bash
  npx expo start --clear
  ```

- **개발 메뉴 열기**: 화면을 가리지 않도록 플로팅 버튼(`toolsButton`)을 숨겨 두었습니다. 실기기는 기기 흔들기, iOS 시뮬레이터는 `Ctrl + Cmd + Z`로 개발 메뉴를 엽니다.

### 5. 전용 iOS 시뮬레이터 실행 (선택, macOS)

여러 브랜치(worktree)를 동시에 띄워야 할 때 전용 시뮬레이터(`tooplay-<폴더명>`)와 빈 포트(8082~)를 자동으로 잡아 주는 스크립트를 사용할 수 있습니다. (먼저 한 번 이상 `LANG=en_US.UTF-8 npm run ios`로 개발 빌드를 생성해 두어야 합니다.)

```bash
npm run dev:sim          # 전용 시뮬레이터 및 개발 서버 실행 + 앱 연결
npm run dev:sim status   # 현재 시뮬레이터/서버 연결 상태 확인
npm run dev:sim:stop     # 개발 서버 및 시뮬레이터 종료
npm run dev:sim:down     # 종료 후 전용 시뮬레이터 삭제
```

## 주요 명령어

| 명령                              | 하는 일                                                 |
| --------------------------------- | ------------------------------------------------------- |
| `npm start`                       | Expo 개발 서버 실행 (`--tunnel`, `--clear` 옵션 지원)   |
| `npm run ios` / `npm run android` | 네이티브 개발 빌드 후 시뮬레이터/에뮬레이터에서 실행    |
| `npm run dev:sim`                 | 전용 iOS 시뮬레이터 및 개발 서버 실행 (macOS)           |
| `npm run lint`                    | ESLint 검사 (아키텍처·다크모드·다국어 규칙 포함)        |
| `npm run typecheck`               | TypeScript 타입 검사 (`tsc --noEmit`)                   |
| `npm run format`                  | Prettier로 코드 서식 정리                               |
| `npm run format:check`            | Prettier 서식 검사                                      |
| `npm test`                        | Jest 테스트 실행 (`npm run test:watch`는 감시 모드)     |
| `npx expo install <패키지>`       | 패키지 추가 (`npm install` 대신 SDK 호환 버전으로 설치) |

## 폴더 구조

```
src/
  app/            화면 라우트 (Expo Router, 파일 하나 = 화면 하나)
  features/       기능 단위 코드 (화면, 컴포넌트, 상태 훅, API, 타입, 스키마)
  shared/
    api/          공통 HTTP 클라이언트 및 공용 API
    entities/     여러 기능이 함께 동기화하는 도메인 캐시
    i18n/         다국어 설정 및 번역 리소스 (ko, ja)
    lib/          날짜, 포맷 등 순수 유틸리티 및 공용 훅
    theme/        디자인 토큰 (색상, 타이포그래피, 간격, 폰트)
    ui/           공용 UI 컴포넌트
docs/
  adr/            아키텍처 및 기술 의사결정 기록 (ADR)
```

계층 규칙: 의존 방향은 `app → features → shared` 단방향만 허용되며, 화면에서 `fetch`를 직접 호출하지 않습니다. 자세한 설계 배경은 `docs/adr/`에서 확인할 수 있습니다.
