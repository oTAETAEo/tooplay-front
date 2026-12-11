// 모든 테스트에 공통으로 적용되는 준비.

// 안전 영역(노치, 홈 인디케이터) 값을 주는 Provider가 테스트에는 없다. 라이브러리가 주는 가짜 값을 쓴다.
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

// gorhom 바텀시트는 reanimated와 제스처로 그려서 테스트에서는 그대로 돌지 않는다.
// 라이브러리가 주는 목은 본문만 그리므로, 손잡이(머리)와 아래 영역도 그리고 시트의 props를 testID "bottom-sheet"에 남긴다.
jest.mock('@gorhom/bottom-sheet', () => {
  const mock = jest.requireActual('@gorhom/bottom-sheet/mock');
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const BottomSheet = ({
    handleComponent: Handle,
    footerComponent: Footer,
    children,
    ...props
  }: {
    handleComponent?: () => unknown;
    footerComponent?: (props: object) => unknown;
    children?: unknown;
  }) =>
    createElement(
      View,
      { testID: 'bottom-sheet', ...props },
      Handle ? createElement(Handle) : null,
      children,
      Footer ? createElement(Footer, { animatedFooterPosition: { value: 0 } }) : null,
    );
  return {
    ...mock,
    __esModule: true,
    default: BottomSheet,
    BottomSheetFooter: ({ children }: { children?: unknown }) => children,
  };
});
