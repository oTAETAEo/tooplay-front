import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { setupI18n } from '@/shared/i18n';
import { ColorSchemeOverride } from '@/shared/theme';
import { encodePolyline } from '@/shared/lib/polyline';

import { RouteMap } from './route-map';

const CONFIG = { token: 'pk.test', style: 'mapbox/streets-v12', darkStyle: 'mapbox/dark-v11' };
const route = [
  { lat: 37.5, lng: 126.9 },
  { lat: 37.7, lng: 127.3 },
  { lat: 37.9, lng: 127.7 },
];
const map = { encoded_polyline: encodePolyline(route), start: route[0], end: route[2] };

beforeAll(() => setupI18n('ko'));

describe('RouteMap', () => {
  test('축척 막대는 뒤로 가기 버튼과 겹쳐서 끄고, Mapbox 로고와 저작권 표시는 그대로 둔다', async () => {
    await render(<RouteMap map={map} width={360} height={360} config={CONFIG} />);

    const props = screen.getByTestId('map-view').props;
    expect(props.scaleBarEnabled).toBe(false);
    expect(props.logoEnabled).not.toBe(false);
    expect(props.attributionEnabled).not.toBe(false);
  });

  test('카메라는 경로 전체에 여백 48을 두고 맞추고, 위는 상태 표시줄 밑에서부터 잰다', async () => {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets: { top: 62, right: 0, bottom: 34, left: 0 },
        }}
      >
        <RouteMap map={map} width={360} height={360} config={CONFIG} />
      </SafeAreaProvider>,
    );

    const { bounds } = screen.getByTestId('map-camera').props;
    expect(bounds).toEqual({
      ne: [127.7, 37.9],
      sw: [126.9, 37.5],
      // 상태 표시줄(62) + 여백 48. 뒤로 가기 버튼(위 8 + 지름 40)과 경로가 겹치지 않는다
      paddingTop: 110,
      paddingRight: 48,
      paddingBottom: 48,
      paddingLeft: 48,
    });
  });

  test('출발·도착 원은 한가운데(좌표)에 있고, 꼬리표는 경로 안쪽에 하나만 보인다', async () => {
    await render(<RouteMap map={map} width={360} height={360} config={CONFIG} />);

    const start = screen.getByTestId('map-start-marker');
    // 원 양옆에 같은 크기 자리를 두어 원이 표시의 가운데(좌표)에 오게 한다
    const [left, dot, right] = start.children as ReturnType<typeof screen.getByTestId>[];
    expect(dot.props.testID).toBe('map-start-dot');
    expect(left.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ opacity: 0 })]),
    );
    expect(right.props.testID).toBe('map-start-label');
    expect(within(start).getByText('START')).toBeOnTheScreen();

    const finish = screen.getByTestId('map-finish-marker');
    expect((finish.children[0] as typeof start).props.testID).toBe('map-finish-label');
  });

  test('라이트·다크가 바뀌어 지도 스타일이 바뀌면 출발·도착 표시를 새로 만든다', async () => {
    const { rerender } = await render(
      <ColorSchemeOverride scheme="light">
        <RouteMap map={map} width={360} height={360} config={CONFIG} />
      </ColorSchemeOverride>,
    );
    const lightStart = screen.getByTestId('map-start-marker');
    const lightFinish = screen.getByTestId('map-finish-marker');

    await rerender(
      <ColorSchemeOverride scheme="dark">
        <RouteMap map={map} width={360} height={360} config={CONFIG} />
      </ColorSchemeOverride>,
    );

    expect(screen.getByTestId('map-view').props.styleURL).toBe('mapbox://styles/mapbox/dark-v11');
    // iOS는 스타일을 바꿀 때 떼었다 다시 붙인 MarkerView를 그리지 않으니, 새 MarkerView를 붙인다
    expect(lightStart).not.toBeOnTheScreen();
    expect(lightFinish).not.toBeOnTheScreen();
    expect(screen.getByTestId('map-start-marker')).toBeOnTheScreen();
    expect(screen.getByTestId('map-finish-marker')).toBeOnTheScreen();
  });

  test('스타일이 그대로면 다시 그려도 출발·도착 표시를 새로 만들지 않는다', async () => {
    const { rerender } = await render(
      <RouteMap map={map} width={360} height={360} config={CONFIG} />,
    );
    const start = screen.getByTestId('map-start-marker');

    await rerender(
      <RouteMap map={map} width={360} height={360} config={CONFIG} bottomInset={10} />,
    );

    expect(start).toBeOnTheScreen();
  });

  test('손으로는 얼마든지 확대할 수 있게 확대 한도를 두지 않는다', async () => {
    await render(<RouteMap map={map} width={360} height={360} config={CONFIG} />);

    expect(screen.getByTestId('map-camera').props.maxZoomLevel).toBeUndefined();
  });

  test('점이 하나뿐이거나 아주 짧은 경로는 처음 화면만 16까지 확대해 가운데에 둔다', async () => {
    const near = { lat: 37.5001, lng: 126.9001 };
    const short = {
      encoded_polyline: encodePolyline([route[0], near]),
      start: route[0],
      end: near,
    };
    await render(<RouteMap map={short} width={360} height={360} config={CONFIG} />);

    const settings = screen.getByTestId('map-camera').props;
    expect(settings.bounds).toBeUndefined();
    expect(settings.zoomLevel).toBe(16);
    expect(settings.centerCoordinate[0]).toBeCloseTo(126.90005, 5);
    expect(settings.centerCoordinate[1]).toBeCloseTo(37.50005, 5);
  });

  test('아래 여백은 bottomInset + 48이고, 바뀌면 다시 맞춘다', async () => {
    const { rerender } = await render(
      <RouteMap map={map} width={360} height={800} config={CONFIG} bottomInset={371} />,
    );
    expect(screen.getByTestId('map-camera').props.bounds.paddingBottom).toBe(419);

    await rerender(
      <RouteMap map={map} width={360} height={800} config={CONFIG} bottomInset={59} />,
    );
    expect(screen.getByTestId('map-camera').props.bounds.paddingBottom).toBe(107);
  });

  test('지도를 옮긴 뒤에도 bottomInset이 바뀌면 경로에 다시 맞춘다', async () => {
    const { rerender } = await render(
      <RouteMap map={map} width={360} height={800} config={CONFIG} bottomInset={371} />,
    );
    await fireEvent(screen.getByLabelText('경로 지도'), 'touchStart');

    await rerender(
      <RouteMap map={map} width={360} height={800} config={CONFIG} bottomInset={59} />,
    );
    expect(screen.getByTestId('map-camera').props.bounds.paddingBottom).toBe(107);
  });

  describe('refitKey(시트가 멈춘 높이)', () => {
    const camera = jest.requireMock<{ __camera: { setCamera: jest.Mock } }>(
      '@rnmapbox/maps',
    ).__camera;
    beforeEach(() => camera.setCamera.mockClear());

    test('맞출 값은 그대로인데 refitKey가 바뀌면 옮겨 둔 지도를 경로로 직접 되돌린다', async () => {
      const { rerender } = await render(
        <RouteMap
          map={map}
          width={360}
          height={800}
          config={CONFIG}
          bottomInset={371}
          refitKey={1}
        />,
      );
      await fireEvent(screen.getByLabelText('경로 지도'), 'touchStart');
      expect(camera.setCamera).not.toHaveBeenCalled();

      await rerender(
        <RouteMap
          map={map}
          width={360}
          height={800}
          config={CONFIG}
          bottomInset={371}
          refitKey={2}
        />,
      );
      expect(camera.setCamera).toHaveBeenCalledTimes(1);
      expect(camera.setCamera).toHaveBeenCalledWith(
        expect.objectContaining({
          bounds: expect.objectContaining({ paddingBottom: 419 }),
          animationDuration: 300,
        }),
      );
    });

    test('맞출 값이 함께 바뀌면 Camera props로 맞추니 직접 옮기지 않는다', async () => {
      const { rerender } = await render(
        <RouteMap
          map={map}
          width={360}
          height={800}
          config={CONFIG}
          bottomInset={371}
          refitKey={1}
        />,
      );

      await rerender(
        <RouteMap
          map={map}
          width={360}
          height={800}
          config={CONFIG}
          bottomInset={59}
          refitKey={0}
        />,
      );
      expect(camera.setCamera).not.toHaveBeenCalled();
      expect(screen.getByTestId('map-camera').props.bounds.paddingBottom).toBe(107);
    });

    test('refitKey가 같으면 다시 그려도 지도를 옮기지 않는다', async () => {
      const { rerender } = await render(
        <RouteMap
          map={map}
          width={360}
          height={800}
          config={CONFIG}
          bottomInset={371}
          refitKey={1}
        />,
      );

      await rerender(
        <RouteMap
          map={map}
          width={360}
          height={800}
          config={CONFIG}
          bottomInset={371}
          refitKey={1}
        />,
      );
      expect(camera.setCamera).not.toHaveBeenCalled();
    });
  });

  test('같은 props로 다시 그리면 카메라 값이 같은 객체다(손으로 옮긴 지도가 튀지 않게)', async () => {
    const { rerender } = await render(
      <RouteMap map={map} width={360} height={800} config={CONFIG} bottomInset={371} />,
    );
    const before = screen.getByTestId('map-camera').props.bounds;

    await rerender(
      <RouteMap map={map} width={360} height={800} config={CONFIG} bottomInset={371} />,
    );
    expect(screen.getByTestId('map-camera').props.bounds).toBe(before);
  });
});
