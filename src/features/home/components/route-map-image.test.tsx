import { render, screen } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { decodePolyline, fitViewport, projectToImage } from '../map-image';
import { MAP_PADDING, RouteMapImage } from './route-map-image';

const SIZE = 360;
const config = { token: 'pk.test', style: 'mapbox/streets-v12' };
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

  test('출발점, 도착점이 없으면 표시 없이 경로만 그린다', async () => {
    await render(
      <RouteMapImage map={{ ...map, start: null, end: null }} size={SIZE} config={config} />,
    );

    expect(screen.getByTestId('route-map-image')).toBeOnTheScreen();
    expect(screen.queryByText('START')).toBeNull();
  });
});
