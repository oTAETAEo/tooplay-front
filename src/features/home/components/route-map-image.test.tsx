import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { setupI18n } from '@/shared/i18n';

import { decodePolyline } from '@/shared/lib/polyline';

import { fitViewport, projectToImage } from '../map-image';
import { MAP_PADDING, RouteMapImage } from './route-map-image';

const SIZE = 360;
const config = { token: 'pk.test', style: 'mapbox/streets-v12', darkStyle: 'mapbox/dark-v11' };
const map = {
  encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
  start: { lat: 38.5, lng: -120.2 },
  end: { lat: 43.252, lng: -126.453 },
};

beforeAll(() => setupI18n('ko'));

describe('RouteMapImage', () => {
  test('Mapbox 정적 지도 이미지를 정사각형으로 그린다', async () => {
    await render(<RouteMapImage map={map} size={SIZE} config={config} />);

    const image = screen.getByTestId('route-map-image');
    // expo-image는 source를 배열로 바꿔 넘긴다
    expect(image.props.source).toEqual([
      expect.objectContaining({
        uri: expect.stringMatching(
          /^https:\/\/api\.mapbox\.com\/styles\/v1\/mapbox\/streets-v12\/static\//,
        ),
      }),
    ]);
  });

  test('START와 FINISH 표시를 이미지 위 출발점, 도착점 위치에 둔다', async () => {
    await render(<RouteMapImage map={map} size={SIZE} config={config} />);

    const viewport = fitViewport(
      decodePolyline(map.encodedPolyline),
      { width: SIZE, height: SIZE },
      MAP_PADDING,
    );
    const start = projectToImage(map.start, viewport, { width: SIZE, height: SIZE });
    const end = projectToImage(map.end, viewport, { width: SIZE, height: SIZE });

    expect(screen.getByTestId('map-start-dot')).toHaveStyle({ left: start.x, top: start.y });
    expect(screen.getByTestId('map-finish-dot')).toHaveStyle({ left: end.x, top: end.y });
    expect(screen.getByText('START')).toBeOnTheScreen();
    expect(screen.getByText('FINISH')).toBeOnTheScreen();
  });

  test('꼬리표 폭을 잰 뒤 이미지 밖으로 잘리지 않게 둔다', async () => {
    await render(<RouteMapImage map={map} size={SIZE} config={config} />);
    const LABEL_WIDTH = 100;

    for (const kind of ['start', 'finish']) {
      const label = screen.getByTestId(`map-${kind}-label`);
      // 폭을 재기 전에는 엉뚱한 자리에 보이지 않게 숨긴다
      expect(label).toHaveStyle({ opacity: 0 });

      await fireEvent(label, 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: LABEL_WIDTH, height: 20 } },
      });

      const { left } = StyleSheet.flatten(screen.getByTestId(`map-${kind}-label`).props.style);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + LABEL_WIDTH).toBeLessThanOrEqual(SIZE);
      expect(screen.getByTestId(`map-${kind}-label`)).toHaveStyle({ opacity: 1 });
    }
  });

  test('출발점과 도착점이 같은 곳이면 두 꼬리표를 겹치지 않게 위아래로 벌린다', async () => {
    await render(<RouteMapImage map={{ ...map, end: map.start }} size={SIZE} config={config} />);
    const layout = { x: 0, y: 0, width: 60, height: 20 };

    for (const kind of ['start', 'finish']) {
      await fireEvent(screen.getByTestId(`map-${kind}-label`), 'layout', {
        nativeEvent: { layout },
      });
    }

    const topOf = (kind: string) =>
      StyleSheet.flatten(screen.getByTestId(`map-${kind}-label`).props.style).top as number;
    expect(Math.abs(topOf('start') - topOf('finish'))).toBeGreaterThanOrEqual(layout.height);
  });

  test('출발점, 도착점이 없으면 표시 없이 경로만 그린다', async () => {
    await render(
      <RouteMapImage map={{ ...map, start: null, end: null }} size={SIZE} config={config} />,
    );

    expect(screen.getByTestId('route-map-image')).toBeOnTheScreen();
    expect(screen.queryByText('START')).toBeNull();
  });
});
