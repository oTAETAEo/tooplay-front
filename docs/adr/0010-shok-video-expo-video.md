# ADR-0010: 쇽 탭의 동영상은 expo-video로, 목록은 세로 페이지 FlatList로

**상태:** Accepted
**날짜:** 2026-12-12
**결정자:** 프로젝트 오너
**관련:** [ADR-0007](0007-home-feed-tabs-and-static-map.md) 탭 구조, [ADR-0004](0004-frontend-libraries-and-conventions.md) 공통 도구, 설계 `docs/superpowers/specs/2026-12-12-shok-feed-design.md`

## 배경 (Context)

- 쇽 탭은 글의 동영상과 사진을 화면 가득 보여 주고 위아래로 한 장씩 넘긴다(`docs/design/shok-mockup.png`).
- 홈 피드는 동영상 썸네일만 보여 줘서 지금까지 동영상 재생 라이브러리가 없었다.
- 쇽 API(`GET /api/v1/post/shok`)는 미디어를 `{ url, thumbnailUrl, type: PHOTO|VIDEO }`로 준다. 동영상은 서버가 처리를 끝낸(READY) 것만 온다.

## 결정 (Decision)

1. 동영상은 `expo-video`(58.0.14)로 재생한다. `npx expo install expo-video`로 넣었고 `app.json`의 `plugins`에 `expo-video`가 들어갔다. 네이티브 모듈이라 개발 빌드를 다시 한다.
2. 목록은 React Native `FlatList`의 `pagingEnabled`로 세로 한 장씩 넘기고, 글 높이는 목록이 차지한 높이(`onLayout`)로 정한다.
3. 화면에 보이는 글(`onViewableItemsChanged`)의 동영상만 재생하고, 쇽 탭이 보이지 않으면(`useIsFocused`) 멈춘다.
4. 플레이어(`useVideoPlayer`)는 지금 글과 바로 앞뒤 글에만 만든다. 그보다 먼 글은 썸네일만 그려 메모리를 아낀다. 앞뒤 글은 미리 버퍼를 채워 넘기자마자 재생된다.
5. Android에서 `contentFit="cover"` 뷰가 겹치면 밖으로 삐져나오는 문제가 있어 `surfaceType="textureView"`를 쓴다(expo-video 문서).

## 검토한 다른 방법

| 방법                                 | 제외한 이유                                                       |
| ------------------------------------ | ----------------------------------------------------------------- |
| `react-native-video`                 | Expo 권장 모듈이 아니고 설정이 더 많다(AGENTS.md: Expo 모듈 우선) |
| 동영상 없이 썸네일만(홈처럼)         | 재빌드가 필요 없지만 쇽의 핵심인 영상 재생이 빠진다               |
| 글마다 플레이어 만들기               | 목록이 길어지면 플레이어가 계속 늘어 메모리가 커진다              |
| 플레이어 하나를 돌려 쓰기(`replace`) | 넘길 때마다 새로 받아 첫 장면이 늦다. 앞뒤 글 미리 받기가 어렵다  |

## 결과 (Consequences)

- 네이티브 코드가 들어와 개발 빌드를 다시 해야 한다(`LANG=en_US.UTF-8 npx expo run:ios`).
- 테스트에서는 `jest.setup.ts`의 가짜 `expo-video`를 쓴다. 가짜 플레이어는 `jest.requireMock('expo-video').__players`에 모인다.
- 다시 볼 것: 쇽 API에 종목 필터와 운동 기록(`stats`)이 없어 시안의 상단 필터와 기록 줄은 뺐다. 백엔드가 값을 주면 붙인다. 동영상 캐시(`useCaching`)는 아직 쓰지 않는다.
