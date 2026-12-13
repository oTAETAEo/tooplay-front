# ADR-0015: 푸시 알림은 React Native Firebase로 FCM 토큰을 받고, 권한과 채널은 expo-notifications로 둔다

**상태:** Accepted
**날짜:** 2026-12-13
**결정자:** 프로젝트 오너
**관련:** [ADR-0014](0014-notifications-rest-without-websocket.md) 알림 REST 확인, [ADR-0003](0003-app-identity-and-backend-contract.md) 앱 식별자, [ADR-0006](0006-social-login-and-development-build.md) 개발 빌드

## 배경 (Context)

- ADR-0014에서 알림과 새 운동은 REST로 확인하고, 실시간은 다음 작업인 푸시(FCM)로 하기로 했다. 이 앱이 소켓을 붙이지 않으니 서버는 늘 푸시로 보낸다.
- 백엔드(develop, 2026-12-13에 코드로 확인)는 이미 푸시를 보낸다.
  - 보내기: Firebase Admin `send()`로 회원에 저장된 **FCM 등록 토큰** 하나에 보낸다(`FcmPushNotificationAdapter`). `notification`(제목, 본문)과 `data`(`type`, `targetUserUid`, `notificationId`, 있으면 `senderUserUid`, `dataUid`, 모두 문자열)를 함께 넣고, Android 채널은 `default`, iOS는 `apns-push-type: alert`다. 토큰이 `UNREGISTERED`면 그 토큰을 지운다.
  - 등록: `PATCH /api/v1/users/fcm-token` 본문 `{ fcmToken }`(500자 이하, 공통 껍데기). 같은 토큰을 가진 다른 회원에게서는 토큰을 지운다.
  - 해제: 앱 헤더(`X-Client-Type: app`)로 `POST /api/v1/auth/logout`을 부르면 서버가 그 회원의 토큰을 지운다. 이 앱의 로그아웃은 이미 그렇게 부른다. 따로 해제 API는 없다.
  - 푸시 제목과 본문은 서버가 한국어로 만든다.
- Firebase 프로젝트는 둘이다(2026-12-13 콘솔 확인).
  - **TOOPLAY**(`too-play-b5b03`, 콘솔 이름 Tooplay-test): Android `com.tooplay.app`, iOS `com.tooplay.front`, APNs 인증 키(팀 `7D9ZR92FQ6`, 개발·프로덕션)가 있다. 원래 테스트용이었지만 처음부터 나누지 않아 테스트·운영 앱이 모두 쓴다. Google 로그인 클라이언트도 이 프로젝트에 있다.
  - **Tooplay-prod**(`tooplay-prod-server`): 같은 두 앱이 등록돼 있지만 APNs 키가 없다.
  - Google Cloud의 FCM API 사용량(최근 30일)은 TOOPLAY에만 있고 Tooplay-prod는 0이다. 테스트·운영 서버가 모두 TOOPLAY 서비스 계정으로 보내고 있다는 뜻이다.
- FCM 토큰은 Firebase 프로젝트에 묶인다. 서버가 다른 프로젝트 키로 보내면 실패한다. 출시된 앱에 문제가 없어야 한다(사용자 요청).

## 결정 (Decision)

### 패키지

1. **`@react-native-firebase/app`, `@react-native-firebase/messaging`(v27)으로 FCM 토큰을 받는다.** 서버가 FCM 토큰으로 보내니 iOS도 FCM 토큰이 필요하다. expo-notifications의 `getDevicePushTokenAsync()`는 iOS에서 APNs 토큰을 주어 서버가 보낼 수 없다. 받기(`onMessage`), 누르기(`onNotificationOpenedApp`, `getInitialNotification`), 토큰 바뀜(`onTokenRefresh`), 토큰 지우기(`deleteToken`)도 RN Firebase의 모듈식 API로 한다.
2. **권한, Android 채널, iOS 푸시 권한(entitlement), Android 알림 아이콘은 `expo-notifications`로 둔다.** RN Firebase의 `requestPermission`은 deprecated이고 expo-notifications를 쓰라고 안내한다. Android 13은 채널이 있어야 권한 창이 뜨는데, RN Firebase만으로는 채널을 만들 수 없다.
   - 두 라이브러리는 iOS 알림 센터의 위임자를 서로 이어 준다(먼저 있던 위임자에게 넘긴다). Android에서는 expo-notifications가 FCM 서비스를 우선순위 -1로 두어 RN Firebase 서비스가 메시지를 받는다. 그래서 함께 써도 받기와 누르기가 RN Firebase로 온다.
   - expo-notifications의 표시 처리기(`setNotificationHandler`)는 두지 않는다. 앱이 앞에 있을 때는 배너를 띄우지 않는다(ADR-0014 결정 2).
   - 두 라이브러리가 Android 매니페스트에 기본 알림 채널(`com.google.firebase.messaging.default_notification_channel_id`)을 각각 넣는다. expo-notifications는 `defaultChannel` 값(`default`)을, RN Firebase는 `firebase.json`의 `messaging_android_notification_channel_id`(없으면 빈 값)를 넣는다. 값이 다르면 매니페스트 합치기가 실패해 Android가 빌드되지 않으니, 저장소 루트의 `firebase.json`에 같은 `default`를 둔다(2026-12-13 추가). 채널 이름을 바꾸면 app.json과 `firebase.json`을 함께 바꾼다.
3. RN Firebase v27은 Firebase Apple SDK를 Swift Package Manager로만 받고 동적 프레임워크를 요구해서, `expo-build-properties`로 `ios.useFrameworks: "dynamic"`을 둔다.

### Firebase 프로젝트와 설정 파일

4. 설정 파일은 `firebase/<프로젝트>/`(`tooplay`, `tooplay-prod`)에 두고 커밋한다. 값(API 키, 프로젝트 id, 앱 id)은 앱 바이너리에 그대로 들어가는 공개 식별자라 비밀이 아니다. 모든 worktree, CI, 나중의 EAS 빌드가 따로 준비 없이 빌드된다.
5. `app.config.ts`가 `FIREBASE_PROJECT`(기본 `tooplay`)로 파일을 고른다. 나머지 앱 설정은 그대로 `app.json`에 둔다.
6. **지금은 개발·출시 빌드 모두 TOOPLAY를 쓴다.** 서버와 출시된 앱이 모두 TOOPLAY라 백엔드를 바꾸지 않아도 바로 동작하고 출시된 앱에 영향이 없다. 테스트와 운영을 나누려면 아래를 함께 한다(백엔드와 같이 하는 다음 작업).
   - Tooplay-prod에 APNs 인증 키를 올린다(같은 키를 두 프로젝트에 올릴 수 있다).
   - 운영 서버의 `FIREBASE_SERVICE_ACCOUNT_B64`를 Tooplay-prod 서비스 계정으로 바꾸고, 새 앱 출시 빌드를 `FIREBASE_PROJECT=tooplay-prod`로 만든다.
   - 바꾸는 순간 출시된 예전 앱(TOOPLAY 토큰)은 푸시를 받지 못하니, 새 앱 출시와 맞추거나 서버가 두 프로젝트로 보내게 한다.

### 앱 동작 (`features/notifications/components/push-watcher.tsx`)

7. 루트 레이아웃에서 스플래시가 끝난 뒤 돈다. 로그인하면 Android 채널(`default`, 이름은 문구 파일)을 만들고, 아직 답하지 않은 권한만 묻고, FCM 토큰을 등록한다. 앱을 열 때마다 등록하고, 토큰이 바뀌면 다시 등록한다. 한 로그인 동안 같은 토큰은 한 번만 보낸다(처음 설치한 기기는 토큰 받기와 토큰 바뀜 알림이 같은 토큰으로 함께 온다. 같은 토큰 등록이 동시에 두 번 가면 예전 서버는 DB 교착으로 500을 냈고, 백엔드 #539가 develop(2026-12-01)과 운영(v1.6.0, 2026-12-10)에서 고쳤다. 앱은 쓸데없는 요청을 줄이려고 그대로 한 번만 보낸다). 실패한 토큰은 다음에 다시 보낸다. 권한을 거절해도 토큰은 등록한다(나중에 설정에서 켜면 바로 받는다).
8. 로그아웃하면 기기의 토큰을 지운다(`deleteToken`). 서버도 로그아웃 때 지우지만, 그 요청이 실패해도 지난 회원의 푸시가 오지 않게 한다. 다음 로그인 때 새 토큰을 받는다.
9. 앱이 앞에 있을 때 받은 푸시는 `notificationKeys.all`을 무효화하는 신호로만 쓴다. 홈 종의 점과 운동 완료 시트가 바로 따라온다.
10. 누른 푸시는 `data`를 알림 화면과 같은 표(`presentation.ts`)로 읽어 같은 곳으로 간다(댓글은 그 글 상세 위 댓글 시트, 팔로우는 보낸 사람 프로필). 갈 곳이 없으면(시스템 알림, 모르는 종류) 알림 화면을 연다. 새 운동(`MY_ACTIVITY`) 푸시로 글을 열었으면 같은 운동으로 운동 완료 시트를 다시 띄우지 않는다.

## 검토한 다른 방법

| 방법                                     | 제외한 이유                                                                                                                                                    |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| expo-notifications만 쓰기                | iOS에서 APNs 토큰을 준다. 서버가 FCM으로 보내니 iOS는 받지 못한다                                                                                              |
| 서버를 Expo 푸시 서비스로 바꾸기         | 백엔드 보내기를 새로 만들어야 하고, 출시된 예전 앱(FCM 토큰)이 받지 못한다                                                                                     |
| RN Firebase만 쓰기                       | 권한 API가 deprecated이고, Android 채널을 만들 수 없어 기본 채널("기타")로 오며, iOS 권한(entitlement)과 아이콘을 직접 설정해야 한다                           |
| 처음부터 개발=TOOPLAY, 출시=Tooplay-prod | Tooplay-prod에 APNs 키가 없고 서버가 TOOPLAY로 보낸다. 백엔드 전환 없이 나누면 출시 빌드가 푸시를 받지 못한다. 고를 수 있게만 만들고 전환은 백엔드와 함께 한다 |
| 설정 파일을 저장소 밖에 두기             | 비밀이 아니고, worktree마다 복사해야 하며 EAS 파일 비밀값이 필요하다                                                                                           |

## 결과 (Consequences)

- iOS 시뮬레이터는 APNs에 등록하지 못해 FCM 토큰을 받지 못한다. 시뮬레이터에서는 권한 창과 앱이 깨지지 않는 것까지만 확인하고, 받기와 누르기는 유료 팀으로 서명한 실기기에서 확인한다.
- iOS가 동적 프레임워크로 빌드된다. 네이티브 라이브러리를 더할 때 동적 프레임워크를 지원하는지 본다.
- 푸시 본문은 서버가 한국어로 만들어서 일본어 사용자도 한국어 푸시를 받고, 목록 문구(앱이 만듦)와 다를 수 있다(ADR-0014 결과). 서버가 회원 언어로 만들게 하는 것은 백엔드 다음 작업이다.
- 백그라운드 데이터 전용 메시지 처리기(`setBackgroundMessageHandler`)는 두지 않는다. 서버는 늘 `notification`을 넣어 시스템이 표시한다.
