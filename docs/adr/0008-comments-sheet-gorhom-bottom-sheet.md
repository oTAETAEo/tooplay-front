# ADR-0008: 화면을 꽉 채워야 하는 바텀시트는 gorhom 바텀시트로 직접 그린다

**상태:** Accepted
**날짜:** 2026-12-12
**결정자:** 프로젝트 오너
**관련:** [ADR-0004](0004-frontend-libraries-and-conventions.md) 공통 도구, 설계 `docs/superpowers/specs/2026-12-12-post-comments-sheet-design.md`

## 배경 (Context)

- 댓글 시트는 react-native-screens의 `formSheet`(iOS 기본 시트)로 70% 높이에서 열고 끝까지 늘릴 수 있게 만들었다.
- iOS 26은 끝까지 올라오지 않은 시트를 화면 가장자리에서 띄워 그린다. Pro Max 실기기에서 양옆과 아래가 비어 보였다. 이 띄움을 끄는 공개 API는 없고, 끝까지 올라온 시트만 가장자리에 붙는다.
- 처음부터 끝까지 올려 여는 방법도 해 봤지만, 원하는 것은 70%에서 열리면서 빈 곳이 없는 시트였다(인스타그램 댓글 시트).
- iOS와 Android가 같은 모양과 동작이어야 한다. `formSheet`는 Android에서 Material 바텀시트를 써서 키보드 처리, 끌기 느낌, 손잡이 모양이 플랫폼마다 다르다.

## 결정 (Decision)

1. 화면을 꽉 채워야 하는 시트(지금은 댓글 시트)는 `@gorhom/bottom-sheet`로 그린다. 앱이 직접 그리므로 iOS와 Android가 같고, 어느 높이에서든 양옆과 아래가 화면에 붙는다.
2. 라우트는 그대로 둔다(`post/[postId]/comments`). `app/_layout.tsx`에서 `presentation: 'transparentModal'`, `animation: 'none'`으로 투명하게 띄우고, 화면 안에 gorhom 시트를 그린다. 시트가 닫히면(`onClose`) 라우트 파일이 `router.back()`한다.
3. 시트는 `snapPoints: ['70%', '100%']`, `topInset`은 상태 표시줄 높이, 아래로 끌어 닫을 수 있다. 머리("댓글")는 `handleComponent`, 이모지 줄과 입력창은 `footerComponent`(`BottomSheetFooter`), 목록은 `BottomSheetFlatList`, 입력창은 `BottomSheetTextInput`이다.
4. 키보드는 gorhom에 맡긴다. 입력창을 누르면 시트를 끝까지 올리고(`keyboardBehavior="extend"`), 시트를 끌기 시작하면 키보드를 내린다(`enableBlurKeyboardOnGesture`). Android는 `adjustResize`.
5. 이모지 줄과 입력창은 `footerComponent` 자리에 두되 gorhom의 `BottomSheetFooter`는 쓰지 않는다. 그것은 키보드가 오르내리기 시작하는 순간 키보드 높이만큼 한 번에 움직여 키보드와 시트보다 먼저 가 있었다. 대신 Reanimated `useAnimatedKeyboard`의 키보드 높이와 시트 위치(`useBottomSheet().animatedPosition`)로 매 프레임 위치를 계산한다(`features/comments/footer-offset.ts`). gorhom은 시트를 `topInset`만큼 내린 영역에 놓으므로 영역 높이는 창 높이에서 상태 표시줄 높이를 뺀다.
6. gorhom은 `footerComponent`를 컴포넌트로 그린다. 그리는 함수가 바뀌면 입력창을 새로 만들어 입력 중인 글과 포커스를 잃으므로, 함수는 한 번만 만들고 바뀌는 내용은 컨텍스트로 넘긴다.
7. 앱 전체를 `GestureHandlerRootView`로 감싼다. reanimated와 gesture-handler는 이미 들어 있어 네이티브 빌드를 새로 할 필요가 없다.
8. 약관 시트(`sheetAllowedDetents: [1]`)와 고르기 시트(`fitToContents`)는 끝까지 올라오거나 내용 높이라 iOS 26에서도 떠 보이지 않으므로 `formSheet`로 둔다.

## 검토한 다른 방법

| 방법                                       | 제외한 이유                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| `formSheet`를 처음부터 끝까지 올려 열기    | 빈 곳은 없어지지만 70%에서 열리지 않는다                                      |
| `formSheet` 70% 유지(iOS 26 기본 모양)     | 양옆과 아래가 비고, iOS와 Android 모양이 다르다                               |
| reanimated와 gesture-handler로 직접 만들기 | 끌기, 스냅, 키보드, 목록 스크롤과 시트 끌기의 경계 처리를 모두 새로 짜야 한다 |

## 결과 (Consequences)

- iOS와 Android에서 댓글 시트가 같은 모양과 동작이다. 시뮬레이터(iPhone 17 Pro, iOS 26)에서 70% 높이에서 양옆과 아래가 붙는 것, 입력창을 누르면 끝까지 올라가 입력창이 키보드 위에 있는 것, 머리를 끌면 키보드가 내려가는 것, 끝까지 내리면 닫히는 것을 확인했다.
- 라이브러리가 하나 늘었다(`@gorhom/bottom-sheet` 5.x). gorhom이 Reanimated 4에서 무시되는 의존성 배열을 넘겨 개발 중 경고가 계속 떠서, 그 경고만 `LogBox.ignoreLogs`로 숨긴다.
- 테스트에서는 `jest.setup.ts`의 목이 시트의 머리, 본문, 아래 영역을 그리고 시트의 props를 `testID="bottom-sheet"`에 남긴다. Reanimated는 라이브러리 목도 실제 모듈을 불러 깨지므로, 앱이 쓰는 것만 흉내 낸 작은 목을 둔다.
- 다시 볼 것: Android 실기기와 Pro Max 실기기에서는 아직 확인하지 않았다.
