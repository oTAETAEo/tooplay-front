import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, type AlertButton } from 'react-native';

import { ApiError } from '@/shared/api/client';
import { getMyProfile } from '@/shared/api/me';
import { registerPostCache } from '@/shared/entities/post';
import { setupI18n } from '@/shared/i18n';
import { getMediaSheetTop } from '@/shared/lib/media-sheet';
import { ToastProvider } from '@/shared/ui';

import { createComment, deleteComment, getComments } from './api';
import { CommentsSheetScreen } from './comments-sheet-screen';
import { makeComment, makeCommentPage } from './test-utils/comment-fixture';

const EMPTY_COUNTS = {
  statusMsg: null,
  followerCount: 0,
  followingCount: 0,
  friendCount: 0,
  galleryCount: 0,
  activityCount: 0,
};

jest.mock('./api', () => ({
  COMMENT_PAGE_SIZE: 20,
  COMMENT_MAX_LENGTH: 500,
  getComments: jest.fn(),
  createComment: jest.fn(),
  deleteComment: jest.fn(),
  reportComment: jest.fn(),
}));
jest.mock('@/shared/api/me', () => ({
  ...jest.requireActual('@/shared/api/me'),
  getMyProfile: jest.fn(),
}));
const mockGetComments = jest.mocked(getComments);
const mockCreateComment = jest.mocked(createComment);
const mockDeleteComment = jest.mocked(deleteComment);

const POST_ID = 5;
const PLACEHOLDER = '라이더님에게 댓글 추가';
const clients: QueryClient[] = [];
const unregisters: (() => void)[] = [];

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(getMyProfile)
    .mockResolvedValue({ nickName: '나', profileImage: null, ...EMPTY_COUNTS });
});
afterEach(() => {
  unregisters.splice(0).forEach((fn) => fn());
  clients.splice(0).forEach((client) => client.clear());
});

async function renderSheet({ myUserId = 3 as number | null, overMedia = false } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  const onCommentCountChange = jest.fn();
  const unregister = registerPostCache({
    adjustCommentCount: (_qc, postId, delta) => {
      if (postId === POST_ID) onCommentCountChange(delta);
    },
  });
  unregisters.push(unregister);
  const onClose = jest.fn();
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
  await render(
    <CommentsSheetScreen
      postId={POST_ID}
      postAuthorId={1}
      postAuthorName="라이더"
      myUserId={myUserId}
      overMedia={overMedia}
      onClose={onClose}
    />,
    { wrapper: Wrapper },
  );
  return { onCommentCountChange, onClose };
}

/** Alert.alert로 띄운 마지막 메뉴에서 그 이름의 버튼을 누른다 */
async function pressAlertButton(text: string) {
  const calls = jest.mocked(Alert.alert).mock.calls;
  const buttons = calls[calls.length - 1]?.[2] as AlertButton[] | undefined;
  const button = buttons?.find((b) => b.text === text);
  if (!button) throw new Error(`no alert button ${text}`);
  await act(async () => button.onPress?.());
}

describe('CommentsSheetScreen', () => {
  beforeEach(() => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined));

  test('댓글 목록을 보여 준다', async () => {
    mockGetComments.mockResolvedValueOnce(
      makeCommentPage([
        makeComment({ id: 2, content: '둘' }),
        makeComment({ id: 1, content: '하나' }),
      ]),
    );
    await renderSheet();

    expect(await screen.findByText('둘')).toBeOnTheScreen();
    expect(screen.getByText('하나')).toBeOnTheScreen();
    expect(screen.getByText('댓글')).toBeOnTheScreen();
  });

  test('70% 높이로 열고, 끝까지 끌어 올릴 수 있다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet();

    const sheet = screen.getByTestId('bottom-sheet');
    expect(sheet).toHaveProp('index', 0);
    expect(sheet).toHaveProp('snapPoints', ['70%', '100%']);
  });

  test('미디어(쇽) 위에서는 60%로 열고 키보드가 올라오면 70%까지만 늘려, 시트 위의 영상이 한 번 더 줄어도 계속 보인다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet({ overMedia: true });

    const sheet = screen.getByTestId('bottom-sheet');
    expect(sheet).toHaveProp('index', 0);
    // 입력창을 누르면 gorhom이 가장 높은 높이(70%)로 올리고(extend), 키보드가 내려가면 60%로 돌린다(restore)
    expect(sheet).toHaveProp('snapPoints', ['60%', '70%']);
    expect(sheet).toHaveProp('keyboardBehavior', 'extend');
    expect(sheet).toHaveProp('keyboardBlurBehavior', 'restore');
  });

  test('미디어(쇽) 위에서는 "댓글" 머리 없이 손잡이만 둔다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet({ overMedia: true });

    expect(screen.queryByText('댓글')).not.toBeOnTheScreen();
    // 화면 읽기 프로그램에는 여전히 댓글 시트라고 알린다
    expect(screen.getByRole('header', { name: '댓글' })).toBeOnTheScreen();
  });

  test('미디어(쇽) 위에서는 뒤를 어둡게 하지 않고, 윗변 위치를 미디어에 알린다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet({ overMedia: true });

    const sheet = screen.getByTestId('bottom-sheet');
    expect(sheet.props.animatedPosition).toBe(getMediaSheetTop());
    const backdrop = sheet.props.backdropComponent({});
    // 투명한 뒷배경. 시트 위(줄어든 영상)를 누르면 닫힌다.
    // opacity 0은 iOS가 터치를 보내지 않아 누르기가 안 되니 쓰지 않는다
    expect(backdrop.props.opacity).toBeUndefined();
    expect(backdrop.props.style).toContainEqual({ backgroundColor: 'rgba(18, 18, 18, 0)' });
    expect(backdrop.props.pressBehavior).toBe('close');
  });

  test('미디어 위 시트가 사라지면 미디어를 원래 크기로 돌린다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet({ overMedia: true });
    getMediaSheetTop().set(300);

    await screen.unmount();

    expect(getMediaSheetTop().get()).toBe(Infinity);
  });

  test('보통 시트는 뒤를 어둡게 하고 미디어 위치 값을 건드리지 않는다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet();

    const sheet = screen.getByTestId('bottom-sheet');
    expect(sheet.props.animatedPosition).toBeUndefined();
    expect(sheet.props.backdropComponent({}).props.pressBehavior).toBeUndefined();
  });

  test('시트를 끝까지 내리면 닫는다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    const { onClose } = await renderSheet();

    expect(screen.getByTestId('bottom-sheet')).toHaveProp('enablePanDownToClose', true);
    await act(async () => screen.getByTestId('bottom-sheet').props.onClose());

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('시트를 끌기 시작하면 키보드를 내린다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet();

    expect(screen.getByTestId('bottom-sheet')).toHaveProp('enableBlurKeyboardOnGesture', true);
  });

  test('목록을 끌면 키보드를 내린다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([makeComment({ content: '하나' })]));
    await renderSheet();
    await screen.findByText('하나');

    expect(screen.getByTestId('comment-list')).toHaveProp('keyboardDismissMode', 'on-drag');
  });

  test('댓글이 없으면 빈 화면 문구를 보여 준다', async () => {
    mockGetComments.mockResolvedValueOnce(makeCommentPage([]));
    await renderSheet();

    expect(await screen.findByText('아직 댓글이 없어요')).toBeOnTheScreen();
  });

  test('댓글을 쓰면 입력창을 비우고 피드 댓글 수를 하나 늘린다', async () => {
    mockGetComments.mockResolvedValue(makeCommentPage([]));
    mockCreateComment.mockResolvedValueOnce({ commentId: 10 });
    const { onCommentCountChange } = await renderSheet();
    await screen.findByText('아직 댓글이 없어요');

    await userEvent.type(screen.getByPlaceholderText(PLACEHOLDER), '안녕');
    await userEvent.press(screen.getByRole('button', { name: '게시' }));

    await waitFor(() => expect(onCommentCountChange).toHaveBeenCalledWith(1));
    expect(mockCreateComment).toHaveBeenCalledWith(POST_ID, '안녕');
    expect(screen.getByPlaceholderText(PLACEHOLDER).props.value).toBe('');
  });

  test('게시를 두 번 빠르게 눌러도 한 번만 보낸다', async () => {
    mockGetComments.mockResolvedValue(makeCommentPage([]));
    mockCreateComment.mockReturnValueOnce(new Promise(() => undefined));
    await renderSheet();
    await screen.findByText('아직 댓글이 없어요');

    await userEvent.type(screen.getByPlaceholderText(PLACEHOLDER), '안녕');
    const button = screen.getByRole('button', { name: '게시' });
    await userEvent.press(button);
    await userEvent.press(button);

    expect(mockCreateComment).toHaveBeenCalledTimes(1);
  });

  test('이모지를 누르면 입력창 끝에 붙는다', async () => {
    mockGetComments.mockResolvedValue(makeCommentPage([]));
    await renderSheet();
    await screen.findByText('아직 댓글이 없어요');

    await userEvent.type(screen.getByPlaceholderText(PLACEHOLDER), '좋아요');
    await userEvent.press(screen.getByText('😂'));

    expect(screen.getByPlaceholderText(PLACEHOLDER).props.value).toBe('좋아요😂');
  });

  test('내 댓글을 길게 누르면 삭제만 있고, 확인하면 지우고 피드 댓글 수를 줄인다', async () => {
    mockGetComments.mockResolvedValue(
      makeCommentPage([makeComment({ id: 7, content: '내 댓글' })]),
    );
    mockDeleteComment.mockResolvedValueOnce(undefined);
    const { onCommentCountChange } = await renderSheet({ myUserId: 3 });

    await userEvent.longPress(await screen.findByText('내 댓글'));
    const menu = jest.mocked(Alert.alert).mock.calls[0]?.[2] as AlertButton[];
    expect(menu.map((b) => b.text)).toEqual(['삭제', '취소']);

    await pressAlertButton('삭제');
    await pressAlertButton('삭제');

    await waitFor(() => expect(onCommentCountChange).toHaveBeenCalledWith(-1));
    expect(mockDeleteComment).toHaveBeenCalledWith(POST_ID, 7);
  });

  test('남의 글의 남의 댓글은 신고만 있다', async () => {
    mockGetComments.mockResolvedValue(makeCommentPage([makeComment({ content: '남의 댓글' })]));
    await renderSheet({ myUserId: 99 });

    await userEvent.longPress(await screen.findByText('남의 댓글'));

    const menu = jest.mocked(Alert.alert).mock.calls[0]?.[2] as AlertButton[];
    expect(menu.map((b) => b.text)).toEqual(['신고', '취소']);
  });

  test('글이 500자를 넘어 실패하면 토스트로 알리고 입력한 글은 남긴다', async () => {
    mockGetComments.mockResolvedValue(makeCommentPage([]));
    mockCreateComment.mockRejectedValueOnce(new ApiError(400, 'COMMENT_014', 'too long'));
    const { onCommentCountChange } = await renderSheet();
    await screen.findByText('아직 댓글이 없어요');

    await userEvent.type(screen.getByPlaceholderText(PLACEHOLDER), '긴 글');
    await userEvent.press(screen.getByRole('button', { name: '게시' }));

    expect(await screen.findByText('댓글은 500자까지 쓸 수 있어요.')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText(PLACEHOLDER).props.value).toBe('긴 글');
    expect(onCommentCountChange).not.toHaveBeenCalled();
  });
});
