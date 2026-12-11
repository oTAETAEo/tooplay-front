import { render, screen, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { setupI18n } from '@/shared/i18n';
import { encodePolyline } from '@/shared/lib/polyline';

import { RouteMap } from './route-map';

const CONFIG = { token: 'pk.test', style: 'mapbox/streets-v12' };
const route = [
  { lat: 37.5, lng: 126.9 },
  { lat: 37.7, lng: 127.3 },
  { lat: 37.9, lng: 127.7 },
];
const map = { encoded_polyline: encodePolyline(route), start: route[0], end: route[2] };

beforeAll(() => setupI18n('ko'));

describe('RouteMap', () => {
  test('축척 막대는 뒤로 가기 버튼과 겹쳐서 끄고, Mapbox 로고와 저작권 표시는 그대로 둔다', async () => {
    await render(<RouteMap map={map} size={360} config={CONFIG} />);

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
        <RouteMap map={map} size={360} config={CONFIG} />
      </SafeAreaProvider>,
    );

    const { bounds } = screen.getByTestId('map-camera').props.defaultSettings;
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
    await render(<RouteMap map={map} size={360} config={CONFIG} />);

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

  test('점이 하나뿐인 경로에서도 카메라가 너무 확대되지 않게 한도를 둔다', async () => {
    const one = { encoded_polyline: encodePolyline([route[0]]), start: route[0], end: route[0] };
    await render(<RouteMap map={one} size={360} config={CONFIG} />);

    expect(screen.getByTestId('map-camera').props.maxZoomLevel).toBe(16);
  });
});
