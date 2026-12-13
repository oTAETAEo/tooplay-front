// 모든 테스트에 공통으로 적용되는 준비.

// 안전 영역(노치, 홈 인디케이터) 값을 주는 Provider가 테스트에는 없다. 라이브러리가 주는 가짜 값을 쓴다.
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

// gorhom 바텀시트는 reanimated와 제스처로 그려서 테스트에서는 그대로 돌지 않는다.
// 라이브러리가 주는 목은 본문만 그리므로, 손잡이(머리)와 아래 영역도 그리고 시트의 props를 testID "bottom-sheet"에 남긴다.
// ref.close()는 onClose를, ref.snapToIndex(i)는 onChange(i)를 바로 부른다.
jest.mock('@gorhom/bottom-sheet', () => {
  const mock = jest.requireActual('@gorhom/bottom-sheet/mock');
  const { createElement, useImperativeHandle } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const BottomSheet = ({
    ref,
    handleComponent: Handle,
    footerComponent: Footer,
    children,
    ...props
  }: {
    ref?: unknown;
    handleComponent?: () => unknown;
    footerComponent?: (props: object) => unknown;
    children?: unknown;
    onClose?: () => void;
    onChange?: (index: number) => void;
  }) => {
    // 시트를 코드로 내리면(ref.close) 애니메이션 없이 바로 onClose를 부르고,
    // 다른 높이로 옮기면(ref.snapToIndex) 바로 onChange를 부른다
    useImperativeHandle(ref, () => ({
      close: () => props.onClose?.(),
      snapToIndex: (index: number) => props.onChange?.(index),
    }));
    return createElement(
      View,
      { testID: 'bottom-sheet', ...props },
      Handle ? createElement(Handle) : null,
      children,
      Footer ? createElement(Footer, { animatedFooterPosition: { value: 0 } }) : null,
    );
  };
  return {
    ...mock,
    __esModule: true,
    default: BottomSheet,
    BottomSheetFooter: ({ children }: { children?: unknown }) => children,
  };
});

// Reanimated는 네이티브 모듈이 있어야 돌아서 가벼운 목을 쓴다(test-utils/reanimated-mock.ts).
jest.mock('react-native-reanimated', () =>
  jest.requireActual('./test-utils/reanimated-mock').reanimatedMock(),
);

// @rnmapbox/maps는 네이티브 뷰라 테스트에서 돌지 않는다. 지도 컴포넌트는 props를 그대로 받는 View로 그리고,
// 토큰 설정(setAccessToken)은 jest.fn으로 둔다. 테스트에서 지도는 testID "map-view"로 찾는다.
// Camera의 ref 명령(setCamera)은 jest.requireMock('@rnmapbox/maps').__camera로 본다.
jest.mock('@rnmapbox/maps', () => {
  const { createElement, useImperativeHandle } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const make =
    (testID?: string) =>
    ({ children, ...props }: { children?: unknown }) =>
      createElement(View, { ...(testID ? { testID } : {}), ...props }, children);
  const camera = { setCamera: jest.fn() };
  const Camera = ({ ref, ...props }: { ref?: unknown; children?: unknown }) => {
    useImperativeHandle(ref, () => camera);
    return make('map-camera')(props);
  };
  const components = {
    MapView: make('map-view'),
    Camera,
    ShapeSource: make(),
    LineLayer: make(),
    MarkerView: make(),
  };
  const setAccessToken = jest.fn();
  return {
    __esModule: true,
    ...components,
    setAccessToken,
    __camera: camera,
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

// Skia는 네이티브(그리고 ESM)라 jest에서 읽을 수 없다. 그리는 요소는 아무것도 그리지 않고,
// 이미지·글꼴 훅은 null을 돌려준다. 그리는 결과를 확인하는 테스트는 파일 안에서 다시 목으로 바꾼다.
jest.mock('@shopify/react-native-skia', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const Noop = () => null;
  return {
    __esModule: true,
    Canvas: (props: object) => createElement(View, { testID: 'skia-canvas', ...props }),
    Group: Noop,
    Image: Noop,
    ColorMatrix: Noop,
    Text: Noop,
    Path: Noop,
    Circle: Noop,
    RoundedRect: Noop,
    Shadow: Noop,
    Paragraph: Noop,
    TextAlign: { Left: 0, Right: 1, Center: 2 },
    rect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
    Skia: {
      Font: () => ({ measureText: () => ({ width: 0, height: 0 }) }),
      Color: (color: string) => color,
      TypefaceFontProvider: { Make: () => ({ registerFont: () => undefined }) },
      // 문단은 크기 0으로 잰다. 그리는 결과를 확인하는 테스트는 파일 안에서 다시 목으로 바꾼다
      ParagraphBuilder: {
        Make: () => {
          const builder = {
            pushStyle: () => builder,
            addText: () => builder,
            pop: () => builder,
            build: () => ({
              layout: () => undefined,
              getHeight: () => 0,
              getLongestLine: () => 0,
              getLineMetrics: () => [],
            }),
          };
          return builder;
        },
      },
      Data: { fromURI: jest.fn() },
      Image: { MakeImageFromEncoded: jest.fn() },
      PathBuilder: {
        Make: () => {
          const builder = { moveTo: () => builder, lineTo: () => builder, build: () => ({}) };
          return builder;
        },
      },
    },
    useImage: () => null,
    useTypeface: () => null,
    drawAsImage: jest.fn(),
    ImageFormat: { JPEG: 3, PNG: 4, WEBP: 6 },
  };
});

// 제스처는 네이티브가 있어야 돈다. 테스트는 자식만 그리고, 값 바꾸기는 스크린 리더 동작으로 확인한다.
jest.mock('react-native-gesture-handler', () => ({
  ...jest.requireActual('react-native-gesture-handler'),
  GestureDetector: ({ children }: { children: unknown }) => children,
}));

// 밀어서 지우기(알림 줄)는 reanimated 워클릿이 있어야 돈다. 테스트는 줄만 그리고, 삭제는 스크린 리더 동작으로 확인한다.
// 밀기 콜백(한 번에 한 줄만 열기 등)은 아래 __swipeables로 직접 부른다.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const { forwardRef, useImperativeHandle, useRef } = jest.requireActual('react');
  const noop = () => undefined;
  // 그려진 밀기 줄마다 props와 close 목을 남긴다. 테스트는 jest.requireMock(...).__swipeables로
  // 밀기 시작(onSwipeableOpenStartDrag) 같은 콜백을 직접 부르고 close가 불렸는지 본다.
  const swipeables: { props: Record<string, unknown>; close: jest.Mock }[] = [];
  return {
    __esModule: true,
    __swipeables: swipeables,
    default: forwardRef((props: { children: unknown }, ref: unknown) => {
      const instance = useRef(null);
      if (!instance.current) {
        instance.current = { props, close: jest.fn() };
        swipeables.push(instance.current);
      }
      instance.current.props = props;
      useImperativeHandle(ref, () => ({
        close: () => instance.current.close(),
        openLeft: noop,
        openRight: noop,
        reset: noop,
      }));
      return props.children;
    }),
  };
});

// 푸시(@react-native-firebase/messaging)는 네이티브 모듈이 있어야 불러올 수 있다. 루트 레이아웃을 그리는 테스트를 위해
// 아무 일도 하지 않는 목을 둔다: 토큰은 없고(null), 듣기 함수는 멈추는 함수를 돌려준다.
// 푸시 동작은 features/notifications/components/push-watcher.test.tsx가 자기 목으로 확인한다.
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(() => Promise.resolve(null)),
  deleteToken: jest.fn(() => Promise.resolve()),
  onTokenRefresh: jest.fn(() => jest.fn()),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(() => Promise.resolve(null)),
}));
