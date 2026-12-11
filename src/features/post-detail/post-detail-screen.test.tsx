import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { ApiError } from '@/shared/api/client';
import { colors } from '@/shared/theme';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getPostDetail, likePost, recordPostView, unlikePost } from './api';
import { postDetailKeys } from './queries';
import { PostDetailScreen } from './post-detail-screen';
import { makePostDetail } from './test-utils/post-detail-fixture';

jest.mock('./api', () => ({
  getPostDetail: jest.fn(),
  recordPostView: jest.fn(),
  likePost: jest.fn(),
  unlikePost: jest.fn(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const mockGetPostDetail = jest.mocked(getPostDetail);
const mockRecordPostView = jest.mocked(recordPostView);
const mockLikePost = jest.mocked(likePost);
const mockUnlikePost = jest.mocked(unlikePost);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
});

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockGetPostDetail.mockReset();
  mockRecordPostView.mockResolvedValue(undefined as never);
});
afterEach(() => queryClient.clear());

async function renderScreen(onLikedChange = jest.fn(), onBack = jest.fn()) {
  await render(<PostDetailScreen postId={1} onLikedChange={onLikedChange} onBack={onBack} />, {
    wrapper,
  });
  return { onLikedChange, onBack };
}

describe('PostDetailScreen', () => {
  test('시안 글: 제목, 좋아요 수, 기록 카드, 종목, 그래프 순서를 보여 준다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    expect(await screen.findByText('Great Ride!')).toBeOnTheScreen();
    expect(screen.getByText('170')).toBeOnTheScreen();
    expect(screen.getByText('Cycle')).toBeOnTheScreen();
    expect(screen.getByText('Wahoo ELEMNT BOLT')).toBeOnTheScreen();
    expect(screen.getByText('거리')).toBeOnTheScreen();
    expect(screen.getByText('칼로리')).toBeOnTheScreen();
    expect(screen.getAllByTestId('line-chart')).toHaveLength(5);
    // 그래프 머리 순서. 같은 이름이 기록 카드에도 있어 그래프 이름만 순서를 본다
    const names = ['파워', '심박수', '속도', '케이던스', '고도'];
    const texts = screen
      .getAllByText(new RegExp(`^(${names.join('|')})$`))
      .map((n) => n.props.children);
    expect(texts).toEqual(names);
  });

  test('러닝 글: 파워 그래프가 없고 페이스 그래프가 있다', async () => {
    mockGetPostDetail.mockResolvedValue({
      activity: makePostDetail({
        type: 'Running',
        power: null,
        pace: {
          unit: '/km',
          xAxisUnit: 'm',
          avg: 5.5,
          max: 4.25,
          graph: [
            { t: 0, v: 6 },
            { t: 1000, v: 4.25 },
          ],
        },
      }),
    });
    await renderScreen();

    expect(await screen.findByText('페이스')).toBeOnTheScreen();
    expect(screen.queryByText('파워')).toBeNull();
    expect(screen.getByText('Run')).toBeOnTheScreen();
  });

  test('좋아요를 누르면 171이 되고 onLikedChange(1, true)를 부른다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    mockLikePost.mockResolvedValue(undefined as never);
    const { onLikedChange } = await renderScreen();

    await userEvent.press(await screen.findByRole('button', { name: '좋아요' }));

    expect(await screen.findByText('171')).toBeOnTheScreen();
    expect(onLikedChange).toHaveBeenCalledWith(1, true);
    expect(mockLikePost).toHaveBeenCalledWith(1);
    expect(mockUnlikePost).not.toHaveBeenCalled();
  });

  test('좋아요가 실패하면 170으로 돌아가고 토스트를 띄우고 onLikedChange(1, false)를 부른다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    mockLikePost.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'POST like'));
    const { onLikedChange } = await renderScreen();

    await userEvent.press(await screen.findByRole('button', { name: '좋아요' }));

    await waitFor(() => expect(onLikedChange).toHaveBeenLastCalledWith(1, false));
    expect(screen.getByText('170')).toBeOnTheScreen();
    expect(await screen.findByText(/네트워크|연결/)).toBeOnTheScreen();
  });

  test('작성자, 소셜, 기기, 종목이 모두 없는 글도 그려진다', async () => {
    mockGetPostDetail.mockResolvedValue({
      activity: makePostDetail({
        author: null,
        social: null,
        device: null,
        dataSource: null,
        type: null,
        map: null,
        images: [],
      }),
    });
    await renderScreen();

    expect(await screen.findByText('Great Ride!')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '뒤로 가기' })).toBeOnTheScreen();
  });

  test('뒤로 가기 원은 흰 화면 위에서도 보이게 테두리와 그림자가 있다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    await screen.findByText('Great Ride!');
    expect(screen.getByTestId('back-button-bg')).toHaveStyle({
      backgroundColor: colors.light.surface,
      borderWidth: 1,
      borderColor: colors.light.border,
      shadowColor: colors.light.shadow,
    });
  });

  test('볼 수 없는 글(POST_001)이면 안내와 뒤로 가기만 있고 다시 시도는 없다', async () => {
    mockGetPostDetail.mockRejectedValue(new ApiError(404, 'POST_001', 'not found'));
    const { onBack } = await renderScreen();

    expect(await screen.findByText(/볼 수 없는 글이에요/)).toBeOnTheScreen();
    expect(screen.queryByText('다시 시도')).toBeNull();

    await userEvent.press(screen.getByText('뒤로 가기'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('받은 글이 있으면 새로고침이 실패해도 화면을 그대로 둔다', async () => {
    mockGetPostDetail.mockResolvedValueOnce({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');

    mockGetPostDetail.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'GET detail'));
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: postDetailKeys.all });
      // 구독자에게 알리는 것이 한 틱 늦게 일어난다
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // 새로고침이 실제로 실패했는지 확인한다(안 그러면 이 테스트는 아무것도 증명하지 못한다)
    expect(queryClient.getQueryState(postDetailKeys.detail(1))?.status).toBe('error');
    expect(screen.getByText('Great Ride!')).toBeOnTheScreen();
    expect(screen.queryByText('다시 시도')).toBeNull();
  });

  test('열면 조회수를 한 번 올린다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();
    await screen.findByText('Great Ride!');

    expect(mockRecordPostView).toHaveBeenCalledTimes(1);
    expect(mockRecordPostView).toHaveBeenCalledWith(1);
  });

  test('댓글 버튼은 글 번호와 글쓴이를 넘겨 댓글 시트를 연다', async () => {
    mockGetPostDetail.mockResolvedValue({ activity: makePostDetail() });
    await renderScreen();

    await userEvent.press(await screen.findByRole('button', { name: '댓글' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/post/[postId]/comments',
      params: { postId: '1', authorId: '7', authorName: '제동은옵션' },
    });
  });
});
