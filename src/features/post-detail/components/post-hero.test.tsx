import { render, screen, userEvent } from '@testing-library/react-native';
import type { SharedValue } from 'react-native-reanimated';

import { setupI18n } from '@/shared/i18n';
import { getMapboxConfig } from '@/shared/lib/mapbox';

import { makePostDetail } from '../test-utils/post-detail-fixture';
import { hasHero, PostHero } from './post-hero';

jest.mock('@/shared/lib/mapbox', () => ({
  ...jest.requireActual('@/shared/lib/mapbox'),
  getMapboxConfig: jest.fn(),
}));

const CONFIG = { token: 'pk.test', style: 'mapbox/streets-v12', darkStyle: 'mapbox/dark-v11' };
/** 가려 둔 쪽(투명, 스크린 리더 숨김)도 찾는다 */
const HIDDEN = { includeHiddenElements: true };
/** 화면 360×800, 사진 칸 4:5(450), 시트는 중간(윗변 450) */
const sheetAt = (top: number) => ({ value: top }) as SharedValue<number>;
const SIZE = {
  width: 360,
  heroHeight: 450,
  containerHeight: 800,
  sheetTop: sheetAt(450),
  mapBottomInset: 350,
};

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.mocked(getMapboxConfig).mockReturnValue(CONFIG);
});

describe('PostHero', () => {
  test('지도와 사진이 둘 다 있으면 지도를 먼저 보이고 버튼으로 바꾼다', async () => {
    const user = userEvent.setup();
    const post = makePostDetail();
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);

    expect(screen.getByTestId('map-view', HIDDEN)).toBeVisible();
    expect(screen.getByTestId('photo-pager', HIDDEN)).not.toBeVisible();

    await user.press(screen.getByRole('button', { name: '사진 보기' }));
    expect(screen.getByTestId('photo-pager', HIDDEN)).toBeVisible();
    expect(screen.getByTestId('map-view', HIDDEN)).not.toBeVisible();

    await user.press(screen.getByRole('button', { name: '지도 보기' }));
    expect(screen.getByTestId('map-view', HIDDEN)).toBeVisible();
    expect(screen.getByTestId('photo-pager', HIDDEN)).not.toBeVisible();
  });

  test('지도와 사진을 바꿔도 둘 다 지우지 않고 가리기만 한다(새로 그리며 하얗게 깜빡이지 않게)', async () => {
    const user = userEvent.setup();
    const post = makePostDetail();
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);
    const map = screen.getByTestId('map-view', HIDDEN);
    const pager = screen.getByTestId('photo-pager', HIDDEN);

    await user.press(screen.getByRole('button', { name: '사진 보기' }));
    await user.press(screen.getByRole('button', { name: '지도 보기' }));

    expect(screen.getByTestId('map-view', HIDDEN)).toBe(map);
    expect(screen.getByTestId('photo-pager', HIDDEN)).toBe(pager);
  });

  test('지도가 보이는 동안은 사진 칸의 동영상을 틀지 않는다', async () => {
    const user = userEvent.setup();
    const players: { play: jest.Mock; pause: jest.Mock }[] =
      jest.requireMock('expo-video').__players;
    players.splice(0);
    const post = makePostDetail({
      images: [
        {
          type: 'VIDEO',
          url: 'https://example.com/v.mp4',
          thumbnail_url: 'https://example.com/t.jpg',
          order: 0,
        },
      ],
    });
    await render(
      <PostHero map={post.map} images={post.images} {...SIZE} videoActive />,
    );
    const player = players[0]!;
    expect(player.play).not.toHaveBeenCalled();

    await user.press(screen.getByRole('button', { name: '사진 보기' }));
    expect(player.play).toHaveBeenCalledTimes(1);

    player.pause.mockClear();
    await user.press(screen.getByRole('button', { name: '지도 보기' }));
    expect(player.pause).toHaveBeenCalled();
  });

  test('지도는 화면 전체 높이, 사진은 4:5 높이로 그리고 지도 아래 여백을 넘긴다', async () => {
    const post = makePostDetail();
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);

    expect(screen.getByLabelText('경로 지도')).toHaveStyle({ width: 360, height: 800 });
    expect(screen.getByTestId('photo-pager', HIDDEN)).toHaveStyle({ width: 360, height: 450 });
    expect(screen.getByTestId('map-camera').props.bounds.paddingBottom).toBe(350 + 48);
  });

  test('시트가 내려가면 사진은 시트 위 공간 가운데로, 바꾸기 버튼은 시트 바로 위로 간다', async () => {
    const post = makePostDetail();
    await render(
      <PostHero map={post.map} images={post.images} {...SIZE} sheetTop={sheetAt(750)} />,
    );

    // (750 - 450) / 2
    expect(screen.getByTestId('hero-photos', HIDDEN)).toHaveStyle({
      transform: [{ translateY: 150 }],
    });
    // 750 - 버튼 40 - 여백 12
    expect(screen.getByTestId('hero-toggle')).toHaveStyle({ transform: [{ translateY: 698 }] });
  });

  test('지도만 있으면 버튼이 없다', async () => {
    const post = makePostDetail({ images: [] });
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);
    expect(screen.getByTestId('map-view')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('사진만 있으면(map null) 사진을 보이고 버튼이 없다', async () => {
    const post = makePostDetail({ map: null });
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);
    expect(screen.getByTestId('photo-pager')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('토큰이 없으면 사진만 보이고 버튼이 없다', async () => {
    jest.mocked(getMapboxConfig).mockReturnValue(null);
    const post = makePostDetail();
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);
    expect(screen.getByTestId('photo-pager')).toBeOnTheScreen();
    expect(screen.queryByTestId('map-view')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('동영상은 그 자리에서 재생하고 소리 버튼을 단다', async () => {
    const post = makePostDetail({
      map: null,
      images: [
        {
          type: 'VIDEO',
          url: 'https://example.com/v.mp4',
          thumbnail_url: 'https://example.com/t.jpg',
          order: 0,
        },
      ],
    });
    await render(
      <PostHero map={post.map} images={post.images} {...SIZE} videoActive />,
    );
    expect(screen.getByRole('button', { name: '일시 정지' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '소리 켜기' })).toBeOnTheScreen();
  });

  test('둘 다 없으면 hasHero가 false이고 아무것도 그리지 않는다', async () => {
    const post = makePostDetail({ map: null, images: [] });
    expect(hasHero(post, CONFIG)).toBe(false);
    expect(hasHero(makePostDetail({ images: [] }), null)).toBe(false);
    expect(hasHero(makePostDetail(), null)).toBe(true);
    expect(hasHero(makePostDetail({ images: [] }), CONFIG)).toBe(true);
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);
    expect(screen.toJSON()).toBeNull();
  });
});
