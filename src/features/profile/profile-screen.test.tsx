import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  render as rntlRender,
  screen,
  userEvent,
  within,
} from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { api } from '@/shared/api/client';
import type { MyProfile } from '@/shared/api/me';
import { trackPostProcessing, untrackPostProcessing } from '@/shared/api/post-processing';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getMyProfileGrid, getMyProfileShokGrid } from './api';
import { ProfileScreen } from './profile-screen';
import type { ProfileGridItem } from './types';

jest.mock('./api', () => ({
  PROFILE_GRID_PAGE_SIZE: 30,
  getMyProfileGrid: jest.fn(),
  getMyProfileShokGrid: jest.fn(),
}));
// 내 프로필(useMyProfile)은 shared/api/me가 같은 모듈 안의 함수를 불러서 그 함수만 바꿀 수 없다.
// 이 화면에서 클라이언트로 가는 요청은 /users/me뿐이라(격자는 ./api 목) 클라이언트를 바꾼다.
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  api: { get: jest.fn() },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
const mockGetMyProfile = jest.mocked(api.get);
const mockGetMyProfileGrid = jest.mocked(getMyProfileGrid);
const mockGetMyProfileShokGrid = jest.mocked(getMyProfileShokGrid);

const profile: MyProfile = {
  nickName: 'TaeTae',
  statusMsg: '안녕하세요',
  profileImage: null,
  followerCount: 3,
  followingCount: 7,
  friendCount: 2,
  galleryCount: 1,
  activityCount: 81,
};

const gridItem = (over: Partial<ProfileGridItem>): ProfileGridItem => ({
  postId: 1,
  title: '오늘의 라이딩',
  thumbnail: 'https://cdn.test/thumb.jpg',
  contentType: 'PHOTO',
  mediaCount: 1,
  isShok: false,
  ...over,
});

const gridPage = (items: ProfileGridItem[]) => ({ items, nextCursor: null, hasNext: false });

const clients: QueryClient[] = [];

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

const render = (ui: ReactElement) => rntlRender(ui, { wrapper: Providers });

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockGetMyProfile.mockResolvedValue(profile);
  mockGetMyProfileGrid.mockResolvedValue(gridPage([]));
  mockGetMyProfileShokGrid.mockResolvedValue(gridPage([]));
});

/** 칸의 세로/가로 비율 */
const tileRatio = (postId: number) => {
  const { width, height } = StyleSheet.flatten(
    screen.getByTestId(`profile-tile-${postId}`).props.style,
  );
  return height / width;
};
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  jest.restoreAllMocks();
});

/**
 * 마지막으로 그린 격자 넘기기 제스처. jest.setup.ts의 GestureDetector 목은 자식만 그려 제스처가 네이티브에 붙지
 * 않는다(jest-utils의 fireGestureHandler도 닿지 않는다). 그래서 받은 gesture를 남겨 두고 그 콜백을 직접 부른다
 * (제스처는 그릴 때마다 새로 만드니 마지막 것을 쓴다)
 */
type RecordedGesture = {
  config: { testId?: string };
  handlers: Partial<
    Record<
      'onStart' | 'onUpdate' | 'onEnd' | 'onFinalize',
      (event: never, success: boolean) => void
    >
  >;
};
type DetectorProps = { gesture: RecordedGesture; children: ReactNode };

function spyGridSwipe() {
  const gestures: RecordedGesture[] = [];
  // 화면이 부르는 모듈 객체 그대로를 바꾼다(import * as는 복사본을 줄 수 있다)
  const handler = jest.requireMock<{ GestureDetector: (props: DetectorProps) => ReactNode }>(
    'react-native-gesture-handler',
  );
  jest.spyOn(handler, 'GestureDetector').mockImplementation(({ gesture, children }) => {
    gestures.push(gesture);
    return children;
  });
  return () => {
    const swipe = gestures.findLast((gesture) => gesture.config.testId === 'profile-grid-swipe');
    if (!swipe) throw new Error('격자 넘기기 제스처를 그리지 않았다');
    return swipe;
  };
}

describe('ProfileScreen', () => {
  test('닉네임, 상태 메시지와 숫자 네 개를 보여 준다', async () => {
    await render(<ProfileScreen />);

    expect(await screen.findByText('TaeTae')).toBeOnTheScreen();
    expect(screen.getByText('안녕하세요')).toBeOnTheScreen();
    const stats = [
      ['운동기록', '81'],
      ['팔로워', '3'],
      ['팔로잉', '7'],
      ['친구', '2'],
    ];
    for (const [label, count] of stats) {
      expect(
        within(screen.getByTestId(`profile-stat-${label}`)).getByText(count),
      ).toBeOnTheScreen();
    }
  });

  test('상태 메시지가 없으면 그 줄을 그리지 않는다', async () => {
    mockGetMyProfile.mockResolvedValue({ ...profile, statusMsg: null });
    await render(<ProfileScreen />);

    expect(await screen.findByText('TaeTae')).toBeOnTheScreen();
    expect(screen.queryByText('안녕하세요')).not.toBeOnTheScreen();
  });

  test('칸을 누르면 그 글 상세를 연다', async () => {
    mockGetMyProfileGrid.mockResolvedValue(gridPage([gridItem({ postId: 10 })]));
    const user = userEvent.setup();
    await render(<ProfileScreen />);

    await user.press(await screen.findByTestId('profile-tile-10'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]',
      params: { postId: '10' },
    });
  });

  test('격자 위에 전체와 쇽 탭이 있고 처음엔 전체가 골라져 있다. 전체 칸은 3:4다', async () => {
    mockGetMyProfileGrid.mockResolvedValue(gridPage([gridItem({ postId: 1 })]));
    await render(<ProfileScreen />);

    await screen.findByTestId('profile-tile-1');
    expect(screen.getByRole('tab', { name: '전체' })).toBeSelected();
    expect(screen.getByRole('tab', { name: '쇽' })).not.toBeSelected();
    expect(tileRatio(1)).toBeCloseTo(4 / 3);
    // 두 격자를 나란히 두고 밀어 넘기므로 쇽 격자도 처음부터 받는다
    expect(mockGetMyProfileShokGrid).toHaveBeenCalledWith(undefined);
  });

  test('쇽 탭을 누르면 쇽 글만 9:16 칸으로 보이고, 칸에 쇽 표시는 붙이지 않는다(모두 쇽이다)', async () => {
    mockGetMyProfileGrid.mockResolvedValue(gridPage([gridItem({ postId: 1 })]));
    mockGetMyProfileShokGrid.mockResolvedValue(
      gridPage([gridItem({ postId: 2, isShok: true, contentType: 'VIDEO', mediaCount: 2 })]),
    );
    const user = userEvent.setup();
    await render(<ProfileScreen />);
    await screen.findByTestId('profile-tile-1');

    await user.press(screen.getByRole('tab', { name: '쇽' }));

    expect(await screen.findByTestId('profile-tile-2')).toBeOnTheScreen();
    expect(screen.queryByTestId('profile-tile-1')).not.toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '쇽' })).toBeSelected();
    expect(tileRatio(2)).toBeCloseTo(16 / 9);
    const tile = within(screen.getByTestId('profile-tile-2'));
    expect(tile.queryByLabelText('쇽에 올린 글')).not.toBeOnTheScreen();
    expect(tile.queryByLabelText('여러 장')).not.toBeOnTheScreen();

    // 전체로 돌아가면 받아 둔 전체 격자를 다시 보인다
    await user.press(screen.getByRole('tab', { name: '전체' }));
    expect(await screen.findByTestId('profile-tile-1')).toBeOnTheScreen();
    expect(mockGetMyProfileGrid).toHaveBeenCalledTimes(1);
  });

  test('격자를 옆으로 미는 동안은 목록 세로 스크롤과 스크롤 바를 끄고, 놓으면 되돌린다', async () => {
    // 목록이 통째로 옆으로 움직이므로 오른쪽 끝의 스크롤 바가 함께 끌려가 보인다(사용자 제보, 2026-12-13)
    mockGetMyProfileGrid.mockResolvedValue(gridPage([gridItem({ postId: 1 })]));
    const gridSwipe = spyGridSwipe();
    await render(<ProfileScreen />);
    await screen.findByTestId('profile-tile-1');
    const grid = () => screen.getByTestId('profile-grid');
    expect(grid()).toHaveProp('scrollEnabled', true);
    expect(grid()).toHaveProp('showsVerticalScrollIndicator', true);

    // 콜백은 이벤트에서 translationX, velocityX만 읽는다
    const event = (translationX: number) => ({ translationX, velocityX: 0 }) as never;
    const handlers = () => gridSwipe().handlers;
    await act(async () => {
      handlers().onStart?.(event(-20), true);
      handlers().onUpdate?.(event(-20), true);
    });

    expect(grid()).toHaveProp('scrollEnabled', false);
    expect(grid()).toHaveProp('showsVerticalScrollIndicator', false);

    // 덜 밀고 놓아 그 탭에 남아도 되돌린다
    await act(async () => {
      handlers().onEnd?.(event(-20), true);
      handlers().onFinalize?.(event(-20), true);
    });

    expect(screen.getByRole('tab', { name: '전체' })).toBeSelected();
    expect(grid()).toHaveProp('scrollEnabled', true);
    expect(grid()).toHaveProp('showsVerticalScrollIndicator', true);
  });

  test('쇽에 올린 글이 없으면 쇽 탭에 쇽 빈 화면 문구를 보인다', async () => {
    const user = userEvent.setup();
    await render(<ProfileScreen />);
    await screen.findByText('아직 올린 글이 없어요');

    await user.press(screen.getByRole('tab', { name: '쇽' }));

    expect(await screen.findByText('아직 쇽에 올린 글이 없어요')).toBeOnTheScreen();
  });

  test('빈 격자는 잠긴 화면처럼 동그라미 속 아이콘으로 보이고, 전체는 카메라, 쇽은 쇽 아이콘이다', async () => {
    const user = userEvent.setup();
    await render(<ProfileScreen />);
    await screen.findByText('아직 올린 글이 없어요');
    // 아이콘은 스크린 리더에서 숨긴 꾸밈이라 숨은 요소까지 찾는다. 동그라미는 보이는 탭 것만 잡힌다
    expect(
      within(screen.getByTestId('profile-grid-empty')).getByTestId(
        'profile-grid-empty-photoCameraThin',
        {
          includeHiddenElements: true,
        },
      ),
    ).toBeOnTheScreen();

    await user.press(screen.getByRole('tab', { name: '쇽' }));

    await screen.findByText('아직 쇽에 올린 글이 없어요');
    // 아이콘은 스크린 리더에서 숨긴 꾸밈이라 숨은 요소까지 찾는다. 동그라미는 보이는 탭 것만 잡힌다
    expect(
      within(screen.getByTestId('profile-grid-empty')).getByTestId(
        'profile-grid-empty-motionPlayThin',
        {
          includeHiddenElements: true,
        },
      ),
    ).toBeOnTheScreen();
  });

  test('쇽 탭의 첫 페이지가 비어 와도 다음 페이지가 있으면 빈 화면 대신 이어 받아 칸을 보인다', async () => {
    mockGetMyProfileShokGrid
      .mockResolvedValueOnce({ items: [], nextCursor: 'next', hasNext: true })
      .mockResolvedValueOnce(gridPage([gridItem({ postId: 5, isShok: true })]));
    const user = userEvent.setup();
    await render(<ProfileScreen />);
    await screen.findByText('아직 올린 글이 없어요');

    await user.press(screen.getByRole('tab', { name: '쇽' }));

    expect(await screen.findByTestId('profile-tile-5')).toBeOnTheScreen();
    expect(mockGetMyProfileShokGrid).toHaveBeenLastCalledWith('next');
    expect(screen.queryByText('아직 쇽에 올린 글이 없어요')).not.toBeOnTheScreen();
  });

  test('처리 중인 글의 스켈레톤 칸은 전체 탭에만 둔다', async () => {
    trackPostProcessing(99);
    const user = userEvent.setup();
    await render(<ProfileScreen />);
    expect(await screen.findByTestId('profile-tile-99')).toBeOnTheScreen();

    await user.press(screen.getByRole('tab', { name: '쇽' }));

    expect(await screen.findByText('아직 쇽에 올린 글이 없어요')).toBeOnTheScreen();
    expect(screen.queryByTestId('profile-tile-99')).not.toBeOnTheScreen();
    untrackPostProcessing(99);
  });

  test('조회수가 오면 사진이든 영상이든 모든 칸 왼쪽 아래에 줄인 숫자로 보이고, 쇽 탭 칸에도 보인다', async () => {
    mockGetMyProfileGrid.mockResolvedValue(
      gridPage([
        gridItem({ postId: 1, viewCount: 4050000 }),
        gridItem({ postId: 2, contentType: 'VIDEO', viewCount: 128 }),
        gridItem({ postId: 3, viewCount: 0 }),
      ]),
    );
    mockGetMyProfileShokGrid.mockResolvedValue(
      gridPage([gridItem({ postId: 4, isShok: true, viewCount: 33890 })]),
    );
    const user = userEvent.setup();
    await render(<ProfileScreen />);

    const tile = async (postId: number) =>
      within(await screen.findByTestId(`profile-tile-${postId}`));
    expect((await tile(1)).getByText('405만')).toBeOnTheScreen();
    expect((await tile(2)).getByText('128')).toBeOnTheScreen();
    expect((await tile(3)).getByText('0')).toBeOnTheScreen();
    // 스크린 리더에는 글 보기와 조회수를 함께 읽는다
    expect(screen.getByTestId('profile-tile-1')).toHaveAccessibleName('글 보기, 조회수 405만');

    await user.press(screen.getByRole('tab', { name: '쇽' }));
    expect((await tile(4)).getByText('3.3만')).toBeOnTheScreen();
  });

  test('조회수가 없거나(서버가 아직 주지 않음) 썸네일이 없는 칸에는 조회수를 붙이지 않는다', async () => {
    mockGetMyProfileGrid.mockResolvedValue(
      gridPage([
        gridItem({ postId: 1 }),
        gridItem({ postId: 2, viewCount: null }),
        gridItem({ postId: 3, thumbnail: null, contentType: null, viewCount: 12 }),
      ]),
    );
    await render(<ProfileScreen />);

    await screen.findByTestId('profile-tile-1');
    expect(screen.queryByTestId('profile-tile-views-1')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('profile-tile-views-2')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('profile-tile-views-3')).not.toBeOnTheScreen();
    expect(screen.getByTestId('profile-tile-1')).toHaveAccessibleName('글 보기');
  });

  test('표시는 하나만: 쇽 글은 여러 장이어도 쇽 표시만, 쇽이 아닌 여러 장 글은 여러 장 표시, 한 장인 보통 글은 없음', async () => {
    mockGetMyProfileGrid.mockResolvedValue(
      gridPage([
        gridItem({ postId: 1 }),
        gridItem({ postId: 2, isShok: true }),
        gridItem({ postId: 3, mediaCount: 3 }),
        gridItem({ postId: 4, isShok: true, mediaCount: 2, contentType: 'VIDEO' }),
      ]),
    );
    await render(<ProfileScreen />);

    const tile = async (postId: number) =>
      within(await screen.findByTestId(`profile-tile-${postId}`));
    expect((await tile(1)).queryByLabelText('쇽에 올린 글')).not.toBeOnTheScreen();
    expect((await tile(1)).queryByLabelText('여러 장')).not.toBeOnTheScreen();
    expect((await tile(2)).getByLabelText('쇽에 올린 글')).toBeOnTheScreen();
    expect((await tile(2)).queryByLabelText('여러 장')).not.toBeOnTheScreen();
    expect((await tile(3)).getByLabelText('여러 장')).toBeOnTheScreen();
    expect((await tile(3)).queryByLabelText('쇽에 올린 글')).not.toBeOnTheScreen();
    expect((await tile(4)).getByLabelText('쇽에 올린 글')).toBeOnTheScreen();
    expect((await tile(4)).queryByLabelText('여러 장')).not.toBeOnTheScreen();
  });

  test('썸네일이 아직 없는 글은 제목을, 제목도 없으면 제목 없음을 보인다', async () => {
    mockGetMyProfileGrid.mockResolvedValue(
      gridPage([
        gridItem({ postId: 1, thumbnail: null, contentType: null, title: '처리 중인 글' }),
        gridItem({ postId: 2, thumbnail: null, contentType: null, title: null }),
      ]),
    );
    await render(<ProfileScreen />);

    expect(await screen.findByText('처리 중인 글')).toBeOnTheScreen();
    expect(screen.getByText('제목 없음')).toBeOnTheScreen();
  });

  test('처리 중인 글은 그 자리에 스켈레톤 칸으로, 격자에 없는 처리 중인 글은 맨 앞에 스켈레톤 칸으로 보인다', async () => {
    mockGetMyProfileGrid.mockResolvedValue(
      gridPage([gridItem({ postId: 10 }), gridItem({ postId: 11 })]),
    );
    trackPostProcessing(11);
    trackPostProcessing(99);
    const user = userEvent.setup();
    await render(<ProfileScreen />);

    await screen.findByTestId('profile-tile-10');
    const tiles = screen.getAllByTestId(/^profile-tile-/).map((tile) => tile.props.testID);
    expect(tiles).toEqual(['profile-tile-99', 'profile-tile-10', 'profile-tile-11']);
    expect(screen.getAllByLabelText('처리 중인 글')).toHaveLength(2);

    // 처리 중인 칸은 열지 않는다(상세가 아직 바뀌지 않았다)
    await user.press(screen.getByTestId('profile-tile-11'));
    expect(router.push).not.toHaveBeenCalled();

    untrackPostProcessing(11);
    untrackPostProcessing(99);
  });

  test('글이 없으면 빈 화면 문구를 보인다', async () => {
    await render(<ProfileScreen />);

    expect(await screen.findByText('아직 올린 글이 없어요')).toBeOnTheScreen();
  });

  test('격자를 못 받으면 머리는 두고 격자 자리에 에러와 다시 시도를 보인다', async () => {
    mockGetMyProfileGrid
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(gridPage([gridItem({ postId: 7 })]));
    const user = userEvent.setup();
    await render(<ProfileScreen />);

    await user.press(await screen.findByRole('button', { name: '다시 시도' }));

    expect(screen.getByText('TaeTae')).toBeOnTheScreen();
    expect(await screen.findByTestId('profile-tile-7')).toBeOnTheScreen();
  });

  test('프로필을 못 받으면 에러를 보여 주고, 다시 시도하면 다시 부른다', async () => {
    mockGetMyProfile.mockRejectedValueOnce(new Error('network'));
    const user = userEvent.setup();
    await render(<ProfileScreen />);

    await user.press(await screen.findByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('TaeTae')).toBeOnTheScreen();
    expect(mockGetMyProfile).toHaveBeenCalledTimes(2);
  });

  test('칸이 없을 때 당겨서 새로고침이 실패하면 에러 화면만 보이고 토스트는 띄우지 않는다', async () => {
    mockGetMyProfileGrid.mockRejectedValue(new Error('network'));
    await render(<ProfileScreen />);
    await screen.findByRole('button', { name: '다시 시도' });

    const { refreshControl } = screen.getByTestId('profile-grid').props;
    await act(async () => {
      refreshControl.props.onRefresh();
    });

    expect(screen.getAllByText('문제가 발생했어요. 잠시 후 다시 시도해 주세요.')).toHaveLength(1);
  });

  test('프로필 편집을 누르면 편집 화면을 연다', async () => {
    const user = userEvent.setup();
    await render(<ProfileScreen />);

    await user.press(await screen.findByRole('button', { name: '프로필 편집' }));

    expect(router.push).toHaveBeenCalledWith('/profile-edit');
  });

  test.each([
    ['팔로워', 'followers'],
    ['팔로잉', 'followings'],
    ['친구', 'friends'],
  ])('%s 숫자를 누르면 그 탭으로 목록을 연다', async (label, tab) => {
    const user = userEvent.setup();
    await render(<ProfileScreen />);

    await user.press(await screen.findByRole('button', { name: new RegExp(label) }));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/follows', params: { tab } });
  });

  test('다른 화면이 내 프로필을 다시 받게 해도 당겨서 새로고침 표시는 켜지지 않는다', async () => {
    await render(<ProfileScreen />);
    await screen.findByText('TaeTae');
    // 팔로워 삭제처럼 다른 화면이 내 프로필 숫자를 다시 받게 한다. 응답은 붙잡아 둔다
    mockGetMyProfile.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      clients[0].invalidateQueries({ queryKey: ['me'] });
      // TanStack Query는 상태 변화를 모아서 다음 틱에 알린다
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    // 화면이 가려진 동안 표시가 켜졌다 꺼지면 iOS가 목록을 아래로 밀어 둔 채 멈춘다
    expect(screen.getByTestId('profile-grid').props.refreshControl.props.refreshing).toBe(false);
  });

  test('운동기록 숫자는 버튼이 아니다', async () => {
    await render(<ProfileScreen />);

    expect(await screen.findByTestId('profile-stat-운동기록')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /운동기록/ })).toBeNull();
  });

  test('탭 화면에는 뒤로 가기 버튼이 없다', async () => {
    await render(<ProfileScreen />);

    expect(await screen.findByRole('button', { name: '프로필 편집' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '뒤로 가기' })).toBeNull();
  });

  test('쌓인 화면에서는 뒤로 가기 버튼을 누르면 onBack을 부른다', async () => {
    const user = userEvent.setup();
    const onBack = jest.fn();
    await render(<ProfileScreen onBack={onBack} />);

    await user.press(await screen.findByRole('button', { name: '뒤로 가기' }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
