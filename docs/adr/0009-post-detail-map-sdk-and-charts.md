# ADR-0009: 글 상세의 지도는 Mapbox 지도 SDK, 그래프는 gifted-charts로 그린다

**상태:** Accepted
**날짜:** 2026-12-12
**결정자:** 프로젝트 오너
**관련:** [ADR-0007](0007-home-feed-tabs-and-static-map.md) 피드의 정적 지도, [ADR-0004](0004-frontend-libraries-and-conventions.md) 공통 도구, 설계 `docs/superpowers/specs/2026-12-12-post-detail-screen-design.md`

## 배경 (Context)

- 피드의 경로 지도는 Mapbox 정적 이미지다(ADR-0007). 움직일 수 없지만 피드에는 충분하다. ADR-0007은 "필요하면 게시글 상세에서 지도 SDK를 쓴다"고 남겨 두었다.
- 글 상세 화면은 손가락으로 지도를 확대하고 옮길 수 있어야 한다. 또 페이스, 고도 같은 값을 그래프로 보여 주고, 손을 올리면 값이 보여야 한다.

## 결정 (Decision)

1. 글 상세 지도는 `@rnmapbox/maps`(10.3.19)로 그린다. 네이티브 라이브러리라 `app.json`의 `plugins`에 넣고 개발 빌드를 다시 한다. 피드는 계속 정적 이미지를 쓴다.
2. 플러그인의 `RNMapboxMapsVersion`은 `11.33.0`이다. `node_modules/@rnmapbox/maps/plugin/install.md`가 10.3.12 이후는 Mapbox Maps SDK 11.33.0 이상이 필요하다고 적고 그 값을 예시로 든다.
3. 그래프는 `react-native-gifted-charts`로 그린다. `react-native-svg` 위에서 그리고 색칠 영역 그라데이션, 평균 점선, 길게 눌러 값 보기(`pointerConfig`)가 들어 있다. 그라데이션용으로 `expo-linear-gradient`(Expo 모듈)를 함께 쓴다.
4. 세 패키지는 `npx expo install`로 넣었다.

## 검토한 다른 방법

| 방법                                    | 제외한 이유                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 피드와 같은 정적 이미지                 | 새 라이브러리가 없지만 확대하고 옮길 수 없다                                                                                                                        |
| `react-native-svg`로 그래프 직접 그리기 | 값 보기를 붙이려면 제스처 처리를 직접 짜야 한다                                                                                                                     |
| `victory-native`                        | 최신판(44)이 요구하는 Skia(`react-native-skia` ≥2.15.5)와 Expo SDK 58이 고정한 `@shopify/react-native-skia` 2.14.0이 맞지 않는다. 맞추려면 SDK 고정값을 어겨야 한다 |

## 결과 (Consequences)

- 네이티브 코드가 들어와 개발 빌드를 다시 해야 한다. `LANG=en_US.UTF-8 npx expo run:ios`로 빌드했고, CocoaPods가 Mapbox SDK(MapboxMaps 11.33.0, MapboxCommon 24.33.0 등)를 내려받아 성공했다.
- 이 환경에서는 Mapbox SDK를 받을 때 `DOWNLOADS:READ` 비공개 토큰(`~/.netrc`, `RNMAPBOX_MAPS_DOWNLOAD_TOKEN`)이 필요하지 않았다(인증 오류 없음). 나중에 401이 나면 Mapbox 계정에서 `DOWNLOADS:READ` 비공개 토큰을 만들어 빌드용 값으로만 넣는다. `EXPO_PUBLIC_`로 시작하는 이름에는 넣지 않는다(앱 번들에 들어간다).
- 지도 SDK의 접근 토큰은 기존 공개 토큰(`EXPO_PUBLIC_MAPBOX_TOKEN`, `pk.`)을 쓴다.
- 다시 볼 것: Android 빌드는 아직 하지 않았다. Skia와 `victory-native`는 Expo SDK가 올리면 다시 검토할 수 있다.
