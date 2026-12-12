import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, type AlertButton } from 'react-native';

import { ApiError } from '@/shared/api/client';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { archivePost, deletePost } from './api';
import { PostMenuSheetScreen } from './post-menu-sheet-screen';

jest.mock('./api', () => ({ archivePost: jest.fn(), deletePost: jest.fn() }));
const mockArchive = jest.mocked(archivePost);
const mockDelete = jest.mocked(deletePost);

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
});
function Wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

const onClose = jest.fn();
const onEdit = jest.fn();
function renderSheet(isMine: boolean) {
  return render(
    <PostMenuSheetScreen postId={5} isMine={isMine} onEdit={onEdit} onClose={onClose} />,
    {
      wrapper: Wrapper,
    },
  );
}

/** Alert.alert로 띄운 마지막 확인 창에서 그 이름의 버튼을 누른다 */
function pressAlertButton(text: string) {
  const calls = jest.mocked(Alert.alert).mock.calls;
  const buttons = calls[calls.length - 1]?.[2] as AlertButton[] | undefined;
  buttons?.find((button) => button.text === text)?.onPress?.();
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockArchive.mockReset().mockResolvedValue(undefined);
  mockDelete.mockReset().mockResolvedValue(undefined);
});
afterEach(() => client.clear());

describe('PostMenuSheetScreen', () => {
  test('내 글이면 수정하기, 아카이브, 영구 삭제하기가 보이고 신고하기는 없다', async () => {
    await renderSheet(true);

    expect(screen.getByRole('button', { name: '수정하기' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '아카이브' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '영구 삭제하기' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '신고하기' })).toBeNull();
  });

  test('남의 글이면 신고하기만 보인다', async () => {
    await renderSheet(false);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: '신고하기' })).toBeOnTheScreen();
  });

  test('수정하기는 수정 화면을 열겠다고 알리고 시트를 닫는다', async () => {
    const user = userEvent.setup();
    await renderSheet(true);

    await user.press(screen.getByRole('button', { name: '수정하기' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onEdit.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
    expect(mockArchive).not.toHaveBeenCalled();
  });

  test('신고하기는 아직 시트만 닫는다', async () => {
    const user = userEvent.setup();
    await renderSheet(false);

    await user.press(screen.getByRole('button', { name: '신고하기' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('아카이브를 누르면 아카이브하고 토스트를 띄우며 닫는다', async () => {
    const user = userEvent.setup();
    await renderSheet(true);

    await user.press(screen.getByRole('button', { name: '아카이브' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mockArchive).toHaveBeenCalledWith(5);
    expect(screen.getByText('글을 아카이브했어요.')).toBeOnTheScreen();
  });

  test('영구 삭제는 확인 창에서 삭제를 눌러야 지운다', async () => {
    const user = userEvent.setup();
    await renderSheet(true);

    await user.press(screen.getByRole('button', { name: '영구 삭제하기' }));
    expect(Alert.alert).toHaveBeenCalledWith(
      '글을 영구 삭제할까요?',
      '삭제한 글은 되돌릴 수 없어요.',
      expect.any(Array),
    );
    expect(mockDelete).not.toHaveBeenCalled();

    pressAlertButton('삭제');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mockArchive).toHaveBeenCalledWith(5);
    expect(mockDelete).toHaveBeenCalledWith(5);
    expect(screen.getByText('글을 삭제했어요.')).toBeOnTheScreen();
  });

  test('확인 창에서 취소하면 지우지 않는다', async () => {
    const user = userEvent.setup();
    await renderSheet(true);

    await user.press(screen.getByRole('button', { name: '영구 삭제하기' }));
    pressAlertButton('취소');

    expect(mockArchive).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('처리 중에는 다시 눌러도 요청이 한 번만 간다', async () => {
    mockArchive.mockReturnValue(new Promise(() => undefined));
    const user = userEvent.setup();
    await renderSheet(true);

    await user.press(screen.getByRole('button', { name: '아카이브' }));
    await user.press(screen.getByRole('button', { name: '아카이브' }));
    await user.press(screen.getByRole('button', { name: '영구 삭제하기' }));

    expect(mockArchive).toHaveBeenCalledTimes(1);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('실패하면 에러 문구를 토스트로 보이고 시트는 그대로 둔다', async () => {
    mockArchive.mockRejectedValue(new ApiError(404, 'POST_005', 'x'));
    const user = userEvent.setup();
    await renderSheet(true);

    await user.press(screen.getByRole('button', { name: '아카이브' }));

    expect(
      await screen.findByText('아카이브할 수 없는 글이에요. 이미 삭제되었을 수 있어요.'),
    ).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });
});
