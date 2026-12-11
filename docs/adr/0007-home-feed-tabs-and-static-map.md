# ADR-0007: 하단 탭은 Expo Router Tabs와 직접 그린 탭 바로, 피드 지도는 Mapbox 정적 이미지로

**상태:** Accepted
**날짜:** 2026-12-11
**결정자:** 프로젝트 오너
**관련:** [ADR-0003](0003-app-identity-and-backend-contract.md) 백엔드 계약, [ADR-0004](0004-frontend-libraries-and-conventions.md) 공통 도구, 설계 `docs/superpowers/specs/2026-12-11-home-feed-and-tab-bar-design.md`

## 배경 (Context)

- 로그인 뒤 홈에 피드를 보여 주고, 화면 아래에 떠 있는 둥근 탭 바(홈, 검색, 쇽, 프로필, 나의 기록)로 오가야 한다(`docs/design/tab-bar-mockup.png`).
- 홈 피드 API `GET /api/v2/post/home`은 경로 지도를 이미지가 아니라 `map.encodedPolyline`(정밀도 5)과 출발점, 도착점으로 준다(develop `b1c0d09e`). 앱이 지도를 그려야 한다.
- 출시된 앱은 Mapbox를 썼다. 교체하는 앱도 같은 지도 모양이 좋다.
- 피드에서는 사진과 지도를 옆으로 넘겨 보고, 목록은 위아래로 스크롤한다.

## 결정 (Decision)

1. **탭 구조**: `src/app/(tabs)/`에 Expo Router `Tabs`를 두고, `tabBar`에 `shared/ui`의 `FloatingTabBar`를 단다. 루트 Stack의 로그인 가드 안에는 `(tabs)` 하나만 둔다. 첫 탭(홈)이 `/`라 로그인 이동(로그인 → 홈 한 번)은 그대로다.
2. **목록 아래 여백**: 탭 바가 화면 위에 떠 있으므로 탭 화면의 스크롤 목록은 `useFloatingTabBarInset()`만큼 아래를 비운다.
3. **피드 지도**: Mapbox Static Images API로 경로선이 그려진 PNG를 받는다(`features/home/map-image.ts`).
   - 중심과 확대 수준을 앱이 Web Mercator로 계산해 주소에 넣는다. 그래서 START/FINISH 표시를 이미지 위 정확한 위치에 React Native 뷰로 겹칠 수 있다.
   - 주소가 8,192자를 넘으면 경로 점을 솎는다.
   - 토큰은 `.env`의 `EXPO_PUBLIC_MAPBOX_TOKEN`(공개 토큰 `pk.`), 스타일은 `EXPO_PUBLIC_MAPBOX_STYLE`(없으면 `mapbox/streets-v12`). 토큰이 없으면 지도 장만 빠진다.
   - Mapbox 로고와 저작권 표시는 약관상 끄지 않는다.

## 검토한 다른 방법

| 방법                                | 제외한 이유                                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------------- |
| Mapbox 지도 SDK(`@rnmapbox/maps`)   | 목록에 지도 뷰 여러 개는 무겁고 옆으로 넘기기 제스처와 부딪힌다. 네이티브 빌드 위험(Xcode 27) |
| 기기 기본 지도(Apple) / Google 지도 | 기존 앱과 모양이 달라진다. Android나 Google은 키와 결제 계정이 필요하다                       |
| 지도 없이 경로선만(SVG)             | 시안과 다르다                                                                                 |
| 기본 탭 바에 스타일만 입히기        | 떠 있는 둥근 모양과 그림자를 맞추기 어렵다                                                    |
| 네이티브 탭(`NativeTabs`)           | iOS 기본 모양이라 시안과 다르다                                                               |

## 결과 (Consequences)

- 네이티브 라이브러리를 추가하지 않아 다시 빌드할 필요가 없다.
- 피드에서는 지도를 움직이거나 확대할 수 없다. 필요하면 게시글 상세에서 지도 SDK를 쓴다.
- 정적 이미지는 요청 수로 요금이 붙는다(월 5만 건 무료, 이후 1,000건당 $1, 2026-12 기준). `expo-image`가 받은 이미지를 캐시한다.
- 다시 볼 것: 검색, 쇽, 프로필, 나의 기록 탭은 지금 "준비 중"이다. 탭마다 따로 설계하고 백엔드에 연결한다. 기존 앱의 Mapbox 스타일 주소를 받으면 `.env`에 넣는다.
