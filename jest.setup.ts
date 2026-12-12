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

// Reanimated는 네이티브 모듈이 있어야 돈다. 라이브러리 목도 실제 모듈을 불러 테스트에서 깨지므로,
// 앱 코드가 쓰는 것(댓글 시트 아래 영역, 쇽 미디어 줄이기)만 가볍게 흉내 낸다. 애니메이션 없이 첫 값으로 그린다.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const sharedValue = <T>(value: T) => ({
    value,
    get() {
      return this.value;
    },
    set(next: T) {
      this.value = next;
    },
  });
  return {
    __esModule: true,
    default: { View },
    useSharedValue: sharedValue,
    makeMutable: sharedValue,
    useAnimatedStyle: (updater: () => object) => updater(),
    useAnimatedKeyboard: () => ({ height: sharedValue(0), state: sharedValue(0) }),
  };
});

// @rnmapbox/maps는 네이티브 뷰라 테스트에서 돌지 않는다. 지도 컴포넌트는 props를 그대로 받는 View로 그리고,
// 토큰 설정(setAccessToken)은 jest.fn으로 둔다. 테스트에서 지도는 testID "map-view"로 찾는다.
jest.mock('@rnmapbox/maps', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const make =
    (testID?: string) =>
    ({ children, ...props }: { children?: unknown }) =>
      createElement(View, { ...(testID ? { testID } : {}), ...props }, children);
  const components = {
    MapView: make('map-view'),
    Camera: make('map-camera'),
    ShapeSource: make(),
    LineLayer: make(),
    MarkerView: make(),
  };
  const setAccessToken = jest.fn();
  return {
    __esModule: true,
    ...components,
    setAccessToken,
    default: { ...components, setAccessToken },
  };
});

// react-native-gifted-charts는 SVG와 제스처로 그려서 테스트에서 돌지 않는다. props를 그대로 받는 View로 대신하고,
// 그래프는 testID "line-chart"로 찾는다.
jest.mock('react-native-gifted-charts', () => {
  const { View } = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  return {
    LineChart: (props: object) => createElement(View, { testID: 'line-chart', ...props }),
  };
});

// expo-video는 네이티브 플레이어라 테스트에서 돌지 않는다. useVideoPlayer는 play, pause를 jest.fn으로 가진 가짜 플레이어를
// 컴포넌트마다 한 번 만들고, 만든 플레이어를 __players에 모은다(테스트에서 jest.requireMock('expo-video').__players로 본다).
// VideoView는 props를 그대로 받는 View이고 testID "video-view"로 찾는다.
type MockVideoPlayer = {
  source: unknown;
  muted: boolean;
  loop: boolean;
  play: jest.Mock;
  pause: jest.Mock;
};
jest.mock('expo-video', () => {
  const { createElement, useState } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const players: MockVideoPlayer[] = [];
  const useVideoPlayer = (source: unknown, setup?: (player: MockVideoPlayer) => void) => {
    const [player] = useState(() => {
      const created: MockVideoPlayer = {
        source,
        muted: false,
        loop: false,
        play: jest.fn(),
        pause: jest.fn(),
      };
      setup?.(created);
      players.push(created);
      return created;
    });
    return player;
  };
  return {
    __esModule: true,
    __players: players,
    useVideoPlayer,
    VideoView: (props: object) => createElement(View, { testID: 'video-view', ...props }),
  };
});
