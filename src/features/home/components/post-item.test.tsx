import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Share } from 'react-native';
import { router } from 'expo-router';

import { formatDateTimeDot } from '@/shared/lib/date';
import { setupI18n } from '@/shared/i18n';

import { getMapboxConfig } from '@/shared/lib/mapbox';
import { TabPagerContext, type TabPagerControl } from '@/shared/ui/tab-pager-swipe';
import { makePost } from '../test-utils/home-fixture';
import { PostItem } from './post-item';

jest.mock('@/shared/lib/mapbox', () => ({
  ...jest.requireActual('@/shared/lib/mapbox'),
  getMapboxConfig: jest.fn(),
}));
const mockGetMapboxConfig = jest.mocked(getMapboxConfig);

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const WIDTH = 360;

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockGetMapboxConfig.mockReturnValue({
    token: 'pk.test',
    style: 'mapbox/streets-v12',
    darkStyle: 'mapbox/dark-v11',
  });
});

async function renderPost(
  overrides: Parameters<typeof makePost>[0] = {},
  onToggleLike = jest.fn(),
  onOpen = jest.fn(),
) {
  const post = makePost(overrides);
  await render(<PostItem post={post} width={WIDTH} onToggleLike={onToggleLike} onOpen={onOpen} />);
  return { post, onToggleLike, onOpen };
}

/**
 * 그린 제스처를 남겨 둔다. jest.setup.ts의 GestureDetector 목은 자식만 그려 제스처가 네이티브에 붙지 않으니
 * 받은 gesture의 콜백을 직접 부른다(profile-screen.test.tsx와 같은 방법)
 */
type RecordedGesture = {
  config: { testId?: string; enabled?: boolean };
  handlers: Partial<
    Record<'onBegin' | 'onUpdate' | 'onEnd', (event: never, success: boolean) => void>
  >;
};
type DetectorProps = { gesture: RecordedGesture; children: ReactNode };

function spyGestures(testId: string) {
  const gestures: RecordedGesture[] = [];
  const handler = jest.requireMock<{ GestureDetector: (props: DetectorProps) => ReactNode }>(
    'react-native-gesture-handler',
  );
  jest.spyOn(handler, 'GestureDetector').mockImplementation(({ gesture, children }) => {
    gestures.push(gesture);
    return children;
  });
  return () => gestures.filter((gesture) => gesture.config.testId === testId);
}

function spyMediaTabSwipe() {
  const all = spyGestures('media-tab-swipe');
  return () => all().at(-1);
}

async function renderPostInTabs(overrides: Parameters<typeof makePost>[0] = {}) {
  const pager: TabPagerControl = {
    activeOffsetX: -15,
    begin: jest.fn(),
    update: jest.fn(),
    end: jest.fn(),
  };
  await render(
    <TabPagerContext.Provider value={pager}>
      <PostItem
        post={makePost(overrides)}
        width={WIDTH}
        onToggleLike={jest.fn()}
        onOpen={jest.fn()}
      />
    </TabPagerContext.Provider>,
  );
  return pager;
}

describe('PostItem', () => {
  test('작성자, 작성 시각, 주소, 제목, 운동 기록을 보여 준다', async () => {
    const { post } = await renderPost();

    expect(screen.getByText('제동은옵션')).toBeOnTheScreen();
    expect(screen.getByText(formatDateTimeDot(post.createdAt), { exact: false })).toBeOnTheScreen();
    expect(screen.getByText('경기도 성남시 분당구 삼평동')).toBeOnTheScreen();
    expect(screen.getByText('Great Ride! 나의 주행은 오늘도 진화를 거듭한다')).toBeOnTheScreen();
    expect(screen.getByText('227.9')).toBeOnTheScreen();
    expect(screen.getByText('2,227')).toBeOnTheScreen();
    expect(screen.getByText('2,345')).toBeOnTheScreen();
    expect(screen.getByText('Garmin Edge 840')).toBeOnTheScreen();
    expect(screen.getByText('170')).toBeOnTheScreen();
    expect(screen.getByText('15')).toBeOnTheScreen();
  });

  test('좋아요를 누르면 누른 상태로 바꿔 달라고 알린다', async () => {
    const { onToggleLike } = await renderPost();

    await userEvent.press(screen.getByRole('button', { name: '좋아요' }));

    expect(onToggleLike).toHaveBeenCalledWith(1, true);
  });

  test('이미 누른 글은 "좋아요 취소" 버튼이고, 누르면 취소를 알린다', async () => {
    const { onToggleLike } = await renderPost({
      social: { likeCount: 171, commentCount: 15, isLiked: true, url: 'https://tooplay.app/p/1' },
    });

    await userEvent.press(screen.getByRole('button', { name: '좋아요 취소' }));

    expect(onToggleLike).toHaveBeenCalledWith(1, false);
  });

  test('공유를 누르면 글 링크로 기기 공유 창을 연다', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await renderPost();

    await userEvent.press(screen.getByRole('button', { name: '공유하기' }));

    expect(share).toHaveBeenCalledWith({ message: 'https://tooplay.app/p/1' });
  });

  test('공유 링크가 없으면 공유 버튼을 숨긴다', async () => {
    await renderPost({
      social: { likeCount: 1, commentCount: 0, isLiked: false, url: null },
    });

    expect(screen.queryByRole('button', { name: '공유하기' })).toBeNull();
  });

  test('본문이 두 줄을 넘으면 "더보기"로 펼친다', async () => {
    await renderPost();
    const body = screen.getByTestId('post-body');
    expect(body).toHaveProp('numberOfLines', 2);

    await fireEvent(
      screen.getByTestId('post-body-measure', { includeHiddenElements: true }),
      'textLayout',
      {
        nativeEvent: { lines: [{}, {}, {}] },
      },
    );
    await userEvent.press(screen.getByRole('button', { name: '더보기' }));

    expect(screen.getByTestId('post-body').props.numberOfLines).toBeUndefined();
    expect(screen.queryByRole('button', { name: '더보기' })).toBeNull();
  });

  test('본문이 두 줄 안이면 "더보기"가 없다', async () => {
    await renderPost();

    await fireEvent(
      screen.getByTestId('post-body-measure', { includeHiddenElements: true }),
      'textLayout',
      {
        nativeEvent: { lines: [{}, {}] },
      },
    );

    expect(screen.queryByRole('button', { name: '더보기' })).toBeNull();
  });

  describe('주소가 없으면 알 수 없음으로 보여 준다', () => {
    test('위치 정보가 없을 때', async () => {
      await renderPost({ location: null });

      expect(screen.queryByText('경기도 성남시 분당구 삼평동')).toBeNull();
      expect(screen.getByText('알 수 없음')).toBeOnTheScreen();
    });

    test('위치는 있지만 주소가 비어 있을 때', async () => {
      await renderPost({ location: { address: null } });

      expect(screen.getByText('알 수 없음')).toBeOnTheScreen();
    });

    test('주소가 있으면 주소를 보여 준다', async () => {
      await renderPost();

      expect(screen.getByText('경기도 성남시 분당구 삼평동')).toBeOnTheScreen();
      expect(screen.queryByText('알 수 없음')).toBeNull();
    });
  });

  describe('값이 없으면 그 부분을 숨긴다', () => {
    test('운동 기록과 기기가 모두 없으면 운동 기록 줄을 숨긴다', async () => {
      await renderPost({ stats: null, dataSource: null });

      expect(screen.queryByTestId('workout-stats')).toBeNull();
    });

    test('사진도 지도도 없으면 미디어 영역을 숨긴다', async () => {
      await renderPost({ media: [], map: null });

      expect(screen.queryByTestId('media-carousel')).toBeNull();
    });

    test('작성자, 글, 소셜 정보가 없어도 깨지지 않고 좋아요 수는 0이다', async () => {
      await renderPost({ author: null, activity: null, social: null });

      expect(screen.getByTestId('post-item')).toBeOnTheScreen();
      expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('사진과 지도', () => {
    test('사진 다음에 지도가 마지막 장으로 온다', async () => {
      await renderPost({
        media: [
          { id: 1, url: 'https://cdn.test/a.jpg', thumbnailUrl: null, type: 'PHOTO' },
          { id: 2, url: 'https://cdn.test/b.jpg', thumbnailUrl: null, type: 'PHOTO' },
        ],
      });

      const slides = screen.getAllByTestId(/^media-slide-/);
      expect(slides.map((s) => s.props.testID)).toEqual([
        'media-slide-photo-1',
        'media-slide-photo-2',
        'media-slide-map',
      ]);
      expect(screen.getByLabelText('3장 중 1번째')).toBeOnTheScreen();
    });

    test('지도가 마지막 장이면 마지막 점을 지도 아이콘으로 그린다', async () => {
      await renderPost({
        media: [{ id: 1, url: 'https://cdn.test/a.jpg', thumbnailUrl: null, type: 'PHOTO' }],
      });

      expect(screen.getByTestId('media-dots').children).toHaveLength(2);
      expect(
        screen.getByTestId('media-dots-last-icon', { includeHiddenElements: true }),
      ).toBeTruthy();
    });

    test('지도 없이 사진만 여러 장이면 점만 그린다', async () => {
      await renderPost({
        media: [
          { id: 1, url: 'https://cdn.test/a.jpg', thumbnailUrl: null, type: 'PHOTO' },
          { id: 2, url: 'https://cdn.test/b.jpg', thumbnailUrl: null, type: 'PHOTO' },
        ],
        map: null,
      });

      expect(screen.getByTestId('media-dots').children).toHaveLength(2);
      expect(
        screen.queryByTestId('media-dots-last-icon', { includeHiddenElements: true }),
      ).toBeNull();
    });

    test('사진 없이 지도만 있으면 지도 한 장이고 장 표시 점이 없다', async () => {
      await renderPost({ media: [] });

      expect(screen.getAllByTestId(/^media-slide-/)).toHaveLength(1);
      expect(screen.getByTestId('media-slide-map')).toBeOnTheScreen();
      expect(screen.queryByTestId('media-dots')).toBeNull();
    });

    describe('옆으로 끌기', () => {
      afterEach(() => jest.restoreAllMocks());

      const event = (translationX: number) =>
        ({ translationX, velocityX: 0, translationY: 0 }) as never;

      test('한 장뿐이면 끌었을 때 아래 탭이 손가락을 따라 넘어간다', async () => {
        const swipe = spyMediaTabSwipe();
        const pager = await renderPostInTabs({ map: null });

        const gesture = swipe();
        expect(gesture?.config.enabled).toBe(true);
        gesture?.handlers.onBegin?.(event(0), true);
        gesture?.handlers.onUpdate?.(event(-120), true);
        gesture?.handlers.onEnd?.(event(-120), true);

        expect(pager.begin).toHaveBeenCalled();
        expect(pager.update).toHaveBeenCalledWith(-120);
        expect(pager.end).toHaveBeenCalledWith(-120, 0);
      });

      test('지도 한 장도 같다', async () => {
        const swipe = spyMediaTabSwipe();
        await renderPostInTabs({ media: [] });

        expect(screen.getByTestId('media-slide-map')).toBeOnTheScreen();
        expect(swipe()?.config.enabled).toBe(true);
      });

      test('여러 장이면 지금처럼 장을 넘기고 탭은 넘기지 않는다', async () => {
        const swipe = spyMediaTabSwipe();
        await renderPostInTabs();

        expect(screen.getByLabelText('2장 중 1번째')).toBeOnTheScreen();
        expect(swipe()).toBeUndefined();
      });

      test('작성자 줄과 좋아요 줄 아래를 끌어도 탭이 넘어간다', async () => {
        const swipes = spyGestures('post-tab-swipe');
        const pager = await renderPostInTabs();

        // 그릴 때마다 새로 만드니 마지막 두 개(작성자 줄, 좋아요 줄 아래)를 본다
        const [head, foot] = swipes().slice(-2);
        expect(head?.config.enabled).toBe(true);
        expect(foot?.config.enabled).toBe(true);
        head?.handlers.onUpdate?.(event(-80), true);
        foot?.handlers.onEnd?.(event(-150), true);

        expect(pager.update).toHaveBeenCalledWith(-80);
        expect(pager.end).toHaveBeenCalledWith(-150, 0);
      });

      test('탭 위에 쌓은 화면이면 넘길 탭이 없어 끄지 않는다', async () => {
        const swipe = spyMediaTabSwipe();
        await renderPost({ map: null });

        expect(swipe()?.config.enabled).toBe(false);
      });
    });

    test('Mapbox 토큰이 없으면 지도 장만 빠진다', async () => {
      mockGetMapboxConfig.mockReturnValue(null);
      await renderPost();

      expect(screen.queryByTestId('media-slide-map')).toBeNull();
      expect(screen.getByTestId('media-slide-photo-11')).toBeOnTheScreen();
    });
  });
  test('댓글 버튼을 누르면 글 번호와 글쓴이를 넘겨 댓글 시트를 연다', async () => {
    await renderPost();

    await userEvent.press(screen.getByRole('button', { name: '댓글' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/comments',
      params: { postId: '1', authorId: '7', authorName: '제동은옵션' },
    });
  });

  test('⋮ 버튼을 누르면 글 번호와 글쓴이를 넘겨 메뉴 시트를 연다', async () => {
    await renderPost();

    await userEvent.press(screen.getByRole('button', { name: '더 보기 메뉴' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/menu',
      params: { postId: '1', authorId: '7' },
    });
  });

  describe('글 상세 열기', () => {
    test('본문을 누르면 글 번호로 연다', async () => {
      const { onOpen } = await renderPost();

      await userEvent.press(screen.getByTestId('post-body'));

      expect(onOpen).toHaveBeenCalledWith(1);
    });

    test('기록 줄을 누르면 글 번호로 연다', async () => {
      const { onOpen } = await renderPost();

      await userEvent.press(screen.getByTestId('workout-stats'));

      expect(onOpen).toHaveBeenCalledWith(1);
    });

    test('사진 슬라이드와 지도 슬라이드를 누르면 글 번호로 연다', async () => {
      const { onOpen } = await renderPost();

      await userEvent.press(screen.getByTestId('media-slide-photo-11'));
      await userEvent.press(screen.getByTestId('media-slide-map'));

      expect(onOpen).toHaveBeenCalledTimes(2);
      expect(onOpen).toHaveBeenNthCalledWith(1, 1);
    });

    test('지도 슬라이드는 "경로 지도"로 읽히고 힌트로 글 자세히 보기를 알린다', async () => {
      await renderPost();

      const slide = screen.getByTestId('media-slide-map');
      expect(slide.props.accessibilityLabel).toBe('경로 지도');
      expect(slide.props.accessibilityHint).toBe('글 자세히 보기');
    });

    test('"더보기"는 눌러도 글 상세를 열지 않고 본문만 펼친다', async () => {
      const { onOpen } = await renderPost();
      await fireEvent(
        screen.getByTestId('post-body-measure', { includeHiddenElements: true }),
        'textLayout',
        { nativeEvent: { lines: [{}, {}, {}] } },
      );

      await userEvent.press(screen.getByRole('button', { name: '더보기' }));

      expect(onOpen).not.toHaveBeenCalled();
      expect(screen.queryByRole('button', { name: '더보기' })).toBeNull();
    });

    test('기록 줄을 눌러 열 수 있어도 항목별 라벨은 그대로 읽힌다', async () => {
      await renderPost();

      expect(screen.getByLabelText('거리 227.9km')).toBeOnTheScreen();
    });

    test('좋아요와 댓글 버튼은 글 상세를 열지 않는다', async () => {
      const { onOpen } = await renderPost();

      await userEvent.press(screen.getByRole('button', { name: '좋아요' }));
      await userEvent.press(screen.getByRole('button', { name: '댓글' }));

      expect(onOpen).not.toHaveBeenCalled();
    });
  });
});
