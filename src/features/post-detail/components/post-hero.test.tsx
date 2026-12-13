import { act, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { setupI18n } from '@/shared/i18n';
import { getMapboxConfig } from '@/shared/lib/mapbox';
import { colors } from '@/shared/theme';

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
afterEach(() => jest.restoreAllMocks());

/**
 * 그린 제스처를 testId로 찾는다. jest.setup.ts의 GestureDetector 목은 자식만 그려 제스처가 네이티브에 붙지
 * 않으니 받은 gesture를 남겨 두고 그 콜백을 직접 부른다(profile-screen.test.tsx와 같은 방식)
 */
type RecordedGesture = {
  config: { testId?: string; enabled?: boolean };
  handlers: {
    onEnd?: (event: { translationY: number; velocityY: number }, success: boolean) => void;
  };
};
function spyGestures() {
  const gestures: RecordedGesture[] = [];
  const handler = jest.requireMock<{
    GestureDetector: (props: { gesture: RecordedGesture; children: ReactNode }) => ReactNode;
  }>('react-native-gesture-handler');
  jest.spyOn(handler, 'GestureDetector').mockImplementation(({ gesture, children }) => {
    gestures.push(gesture);
    return children;
  });
  return (testId: string) => gestures.findLast((gesture) => gesture.config.testId === testId);
}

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
    await render(<PostHero map={post.map} images={post.images} {...SIZE} videoActive />);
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
    await render(<PostHero map={post.map} images={post.images} {...SIZE} videoActive />);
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

  test('사진 칸 위아래로 남는 곳은 화면 바탕(background)색이라 떠 있는 시트와 구분된다', async () => {
    const post = makePostDetail({ map: null });
    await render(<PostHero map={post.map} images={post.images} {...SIZE} />);
    expect(screen.getByTestId('post-hero')).toHaveStyle({
      backgroundColor: colors.light.background,
    });
  });

  describe('아래 상태에서 위로 쓸어 시트 올리기', () => {
    // 아래 상태: 시트 윗변 = 800 - 아래 높이 63
    const PEEK = { ...SIZE, sheetTop: sheetAt(737), mapBottomInset: 63 };

    test('사진은 어디서든 위로 쓸면 onSwipeUp을 부르고, 짧거나 아래로 쓸면 부르지 않는다', async () => {
      const gesture = spyGestures();
      const onSwipeUp = jest.fn();
      const post = makePostDetail({ map: null });
      await render(
        <PostHero map={post.map} images={post.images} {...PEEK} onSwipeUp={onSwipeUp} />,
      );
      const swipe = gesture('hero-photo-swipe-up');
      expect(swipe?.config.enabled).toBe(true);

      await act(() => swipe?.handlers.onEnd?.({ translationY: -10, velocityY: -50 }, true));
      await act(() => swipe?.handlers.onEnd?.({ translationY: 60, velocityY: 0 }, true));
      expect(onSwipeUp).not.toHaveBeenCalled();

      await act(() => swipe?.handlers.onEnd?.({ translationY: -60, velocityY: 0 }, true));
      expect(onSwipeUp).toHaveBeenCalledTimes(1);
    });

    test('지도는 손잡이 바로 위 80 띠에서만 받고, 나머지 지도는 끌어 옮길 수 있게 둔다', async () => {
      const gesture = spyGestures();
      const onSwipeUp = jest.fn();
      const post = makePostDetail();
      await render(
        <PostHero map={post.map} images={post.images} {...PEEK} onSwipeUp={onSwipeUp} />,
      );

      // 띠 아래 끝 = 화면 800 - 아래 높이 63
      expect(screen.getByTestId('hero-swipe-band')).toHaveStyle({ top: 657, height: 80 });
      expect(gesture('hero-photo-swipe-up')?.config.enabled).toBe(false);
      await act(() =>
        gesture('hero-map-swipe-up')?.handlers.onEnd?.({ translationY: -50, velocityY: 0 }, true),
      );
      expect(onSwipeUp).toHaveBeenCalledTimes(1);
    });

    test('사진으로 바꾸면 띠를 치우고 사진 쪽 손짓을 켠다', async () => {
      const user = userEvent.setup();
      const gesture = spyGestures();
      const post = makePostDetail();
      await render(
        <PostHero map={post.map} images={post.images} {...PEEK} onSwipeUp={jest.fn()} />,
      );

      await user.press(screen.getByRole('button', { name: '사진 보기' }));
      expect(screen.queryByTestId('hero-swipe-band')).toBeNull();
      expect(gesture('hero-photo-swipe-up')?.config.enabled).toBe(true);
    });

    test('onSwipeUp이 없으면(시트가 아래가 아니면) 띠도 손짓도 없다', async () => {
      const gesture = spyGestures();
      const post = makePostDetail();
      await render(<PostHero map={post.map} images={post.images} {...SIZE} />);

      expect(screen.queryByTestId('hero-swipe-band')).toBeNull();
      expect(gesture('hero-photo-swipe-up')?.config.enabled).toBe(false);
    });
  });
});
