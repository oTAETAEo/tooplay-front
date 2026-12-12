# tooplay-front

Expo(React Native) 앱. iOS와 Android를 함께 만든다.

## 시작하기

```bash
npm install
cp .env.example .env   # 서버 주소 채우기
npm start              # 터미널에서 i(iOS) 또는 a(Android)
```

개발 빌드(`npx expo run:ios`)에는 `expo-dev-client`가 있다. 실기기는 `npm start`가 보여 주는 QR을 폰 카메라로 찍어 붙는다. 폰과 맥이 같은 와이파이에 없으면(핫스팟 없이) 터널로 띄운다.

```bash
npx expo start --tunnel   # 폰은 인터넷만 되면 된다. LAN보다 느리다
```

## 명령어

| 명령                              | 하는 일                                                  |
| --------------------------------- | -------------------------------------------------------- |
| `npm start`                       | 개발 서버 실행 (`npx expo start --tunnel`은 터널로)      |
| `npm run ios` / `npm run android` | 시뮬레이터/에뮬레이터에서 바로 실행                      |
| `npm run lint`                    | ESLint 검사                                              |
| `npm run typecheck`               | TypeScript 타입 검사                                     |
| `npm run format`                  | Prettier로 서식 정리                                     |
| `npx expo install <패키지>`       | 패키지 추가 (npm install 대신, SDK에 맞는 버전으로 설치) |

## 폴더 구조

```
src/
  app/            화면(라우트). 파일 하나 = 화면 하나 (Expo Router)
  features/       기능 단위 코드: 화면 조각, 상태 훅, API, 타입
  shared/
    theme/        디자인 토큰 (색, 간격, 모서리, 글자) — Figma 값으로 교체
    ui/           공용 컴포넌트 (Screen, AppText)
    api/          공통 HTTP 클라이언트
```

계층 규칙: 화면은 상태 훅만 부르고, 상태 훅은 기능의 API 파일을 부르며, API 파일은 `shared/api/client`를 쓴다. 화면에서 `fetch`를 직접 쓰지 않는다.
