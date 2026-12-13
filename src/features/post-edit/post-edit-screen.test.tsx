import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { usePreventRemove } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import { ApiError } from '@/shared/api/client';
import { untrackPostProcessing } from '@/shared/api/post-processing';
import { readLocalFileSize, uploadFileToUrl } from '@/shared/api/upload';
import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getPostEdit, requestMediaUploadUrls, savePostEdit } from './api';
import { MAX_POST_PHOTO_BYTES } from './media-file';
import { getLibraryPage, resolveLibraryAsset } from './media-library';
import { PostEditScreen } from './post-edit-screen';
import type { PostEditInfo } from './types';

jest.mock('expo-router', () => ({ usePreventRemove: jest.fn() }));
// 미디어 줄의 끌기 제스처는 네이티브 제스처와 reanimated가 있어야 돈다. 테스트는 칸만 그리고
// 순서 바꾸기는 스크린 리더 동작(앞으로/뒤로 옮기기)으로 확인한다
jest.mock('react-native-gesture-handler', () => ({
  ...jest.requireActual('react-native-gesture-handler'),
  GestureDetector: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('./media-library', () => ({
  ...jest.requireActual('./media-library'),
  ensureLibraryAccess: jest.fn(async () => 'all'),
  getLibraryPage: jest.fn(),
  resolveLibraryAsset: jest.fn(),
  subscribeLibraryChanges: jest.fn(() => () => {}),
  openLibrarySelection: jest.fn(),
}));
jest.mock('./editor/use-editor-assets', () => ({
  ...jest.requireActual('./editor/use-editor-assets'),
  useWorkingImage: () => ({ image: null, isError: false }),
  useEditorFonts: () => ({ bold: {}, regular: {} }),
}));
jest.mock('@/shared/api/upload', () => ({
  uploadFileToUrl: jest.fn(),
  readLocalFileSize: jest.fn(),
}));
jest.mock('./api', () => ({
  getPostEdit: jest.fn(),
  savePostEdit: jest.fn(),
  requestMediaUploadUrls: jest.fn(),
  getPostWorkout: jest.fn(() => new Promise(() => {})),
}));

const mockGet = jest.mocked(getPostEdit);
const mockSave = jest.mocked(savePostEdit);
const mockPrevent = jest.mocked(usePreventRemove);
const lastPrevent = () => mockPrevent.mock.calls[mockPrevent.mock.calls.length - 1];

const info: PostEditInfo = {
  title: '오늘의 라이딩',
  content: '한강 한 바퀴',
  tags: ['#한강'],
  media: [
    {
      id: 10,
      url: 'https://cdn.test/10.jpg',
      thumbnailUrl: 'https://cdn.test/10.webp',
      type: 'PHOTO',
    },
    {
      id: 11,
      url: 'https://cdn.test/11.mp4',
      thumbnailUrl: 'https://cdn.test/11.webp',
      type: 'VIDEO',
    },
  ],
  shokVisibility: false,
  activityScope: 'FRIEND',
  activityType: 'Cycling',
  graphVisibility: {
    gps: true,
    power: true,
    pace: false,
    heartRate: true,
    speed: true,
    cadence: true,
  },
};

const clients: QueryClient[] = [];
function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  clients.push(client);
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

const onClose = jest.fn();
async function renderScreen(over: Partial<PostEditInfo> = {}) {
  mockGet.mockResolvedValue({ ...info, ...over });
  await render(<PostEditScreen postId={7} onClose={onClose} />, { wrapper: Providers });
  await screen.findByDisplayValue(over.title ?? '오늘의 라이딩');
}

const saveButton = () => screen.getByRole('button', { name: '저장' });
const savedBody = () => mockSave.mock.calls[0][1];

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  mockSave.mockResolvedValue(undefined);
});
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  untrackPostProcessing(7);
});

describe('글 수정 화면', () => {
  test('지금 값(제목, 본문, 태그, 미디어, 공개 범위, 그래프)을 채워 보이고, 바꾸기 전에는 저장할 수 없다', async () => {
    await renderScreen();

    expect(screen.getByDisplayValue('한강 한 바퀴')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '#한강 태그 빼기' })).toBeOnTheScreen();
    expect(screen.getByLabelText('1번째 사진')).toBeOnTheScreen();
    expect(screen.getByLabelText('2번째 동영상')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '친구' })).toBeSelected();
    expect(screen.getByRole('switch', { name: '파워' })).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();
  });

  test('사이클링은 페이스 그래프를 감춘다', async () => {
    await renderScreen();
    expect(screen.queryByRole('switch', { name: '페이스' })).toBeNull();
  });

  test('러닝은 파워 그래프를 감춘다', async () => {
    await renderScreen({ activityType: 'Running' });
    expect(screen.queryByRole('switch', { name: '파워' })).toBeNull();
    expect(screen.getByRole('switch', { name: '페이스' })).toBeOnTheScreen();
  });

  test('제목을 고쳐 저장하면 수정 요청을 보내고 알린 뒤 닫는다', async () => {
    await renderScreen();
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText('제목'));
    await user.type(screen.getByLabelText('제목'), '저녁 라이딩');
    await user.press(saveButton());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mockSave).toHaveBeenCalledWith(7, {
      title: '저녁 라이딩',
      content: '한강 한 바퀴',
      tags: ['#한강'],
      media: [
        { id: 10, type: 'PHOTO' },
        { id: 11, type: 'VIDEO' },
      ],
      shokVisibility: false,
      activityScope: 'FRIEND',
      graphVisibility: info.graphVisibility,
    });
    expect(screen.getByText('글을 수정했어요.')).toBeOnTheScreen();
  });

  test('제목이 2자보다 짧으면 칸 아래에 알리고 보내지 않는다', async () => {
    await renderScreen();
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText('제목'));
    await user.type(screen.getByLabelText('제목'), '가');
    await user.press(saveButton());

    expect(await screen.findByText('제목은 2자 이상 입력해 주세요.')).toBeOnTheScreen();
    expect(mockSave).not.toHaveBeenCalled();
  });

  test('미디어 순서를 바꾸면 그 순서로 보낸다(스크린 리더의 뒤로 옮기기)', async () => {
    await renderScreen();

    fireEvent(screen.getByLabelText('1번째 사진'), 'accessibilityAction', {
      nativeEvent: { actionName: 'moveAfter' },
    });
    expect(await screen.findByLabelText('1번째 동영상')).toBeOnTheScreen();
    await userEvent.setup().press(saveButton());

    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(savedBody().media).toEqual([
      { id: 11, type: 'VIDEO' },
      { id: 10, type: 'PHOTO' },
    ]);
  });

  test('쇽을 켜면 공개 범위는 전체 공개로 고정되고, 마지막 미디어를 빼면 쇽이 꺼지고 켤 수 없다', async () => {
    await renderScreen();
    const user = userEvent.setup();

    fireEvent(screen.getByRole('switch', { name: '쇽에 올리기' }), 'valueChange', true);
    const everyone = await screen.findByRole('radio', { name: '전체 공개' });
    expect(everyone).toBeSelected();
    expect(everyone).toBeDisabled();

    await user.press(screen.getByRole('button', { name: '1번째 사진, 빼기' }));
    await user.press(screen.getByRole('button', { name: '1번째 동영상, 빼기' }));

    const shok = screen.getByRole('switch', { name: '쇽에 올리기' });
    expect(shok).toHaveProp('value', false);
    expect(shok).toBeDisabled();
    expect(screen.getByText('쇽에 올리려면 사진이나 영상이 필요해요.')).toBeOnTheScreen();

    await user.press(saveButton());
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(savedBody()).toMatchObject({
      media: [],
      shokVisibility: false,
      activityScope: 'FRIEND',
    });
  });

  test('태그는 띄어쓰기로 칩이 되고(# 붙임), 칩을 누르면 빠진다', async () => {
    await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('태그'), '야간 ');
    expect(screen.getByRole('button', { name: '#야간 태그 빼기' })).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: '#한강 태그 빼기' }));
    await user.press(saveButton());

    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(savedBody().tags).toEqual(['#야간']);
  });

  test('완료를 누르지 않은 태그도 저장 버튼을 켜고 저장할 때 들어간다', async () => {
    await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('태그'), '야간');
    expect(saveButton()).toBeEnabled();
    await user.press(saveButton());

    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(savedBody().tags).toEqual(['#한강', '#야간']);
  });

  test('붙여 넣은 글은 띄어쓰기·쉼표로 나누어 칩으로 만들고, 대소문자만 다른 태그는 넣지 않는다', async () => {
    await renderScreen();

    await fireEvent.changeText(screen.getByLabelText('태그'), 'run,Ride ride');

    expect(screen.getByRole('button', { name: '#run 태그 빼기' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '#Ride 태그 빼기' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '#ride 태그 빼기' })).toBeNull();
    expect(screen.getByLabelText('태그')).toHaveDisplayValue('ride');
  });

  test('제목 끝에 공백만 더하면 저장할 것이 없다', async () => {
    await renderScreen();
    await userEvent.setup().type(screen.getByLabelText('제목'), ' ');
    expect(saveButton()).toBeDisabled();
  });

  test('저장을 빠르게 두 번 눌러도 한 번만 보낸다', async () => {
    await renderScreen();
    let finishSave = () => {};
    mockSave.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    await userEvent.setup().type(screen.getByLabelText('제목'), '!');

    // 버튼이 꺼지기 전(같은 프레임)에 두 번 누른다
    const button = saveButton();
    await act(async () => {
      void fireEvent.press(button);
      void fireEvent.press(button);
    });
    await waitFor(() => expect(mockSave).toHaveBeenCalled());
    expect(mockSave).toHaveBeenCalledTimes(1);

    finishSave();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  test('고르기 화면에서 고른 것 중 조건에 맞는 것만 넣고, 맞지 않은 것은 알린다. 저장하면 올린 뒤 보낸다', async () => {
    jest.mocked(getLibraryPage).mockResolvedValue({
      assets: [
        { id: 'big', uri: 'ph://big', type: 'image', duration: 0, creationTime: 0 },
        { id: 'a', uri: 'ph://a', type: 'image', duration: 0, creationTime: 0 },
      ],
      endCursor: 'a',
      hasNextPage: false,
    });
    jest.mocked(resolveLibraryAsset).mockImplementation(async (asset) => ({
      uri: `file:///DCIM/${asset.id}.jpg`,
      fileName: `${asset.id}.jpg`,
      type: 'image',
    }));
    jest
      .mocked(readLocalFileSize)
      .mockImplementation(async (uri) => (uri.includes('big') ? MAX_POST_PHOTO_BYTES + 1 : 100));
    jest.mocked(requestMediaUploadUrls).mockImplementationOnce(async (slots) => ({
      media: slots.map((slot) => ({
        slotId: slot.slotId,
        type: slot.type,
        file: { presignedUrl: 'https://s3.test/put', tmpUrl: 'tmp/a.jpg' },
      })),
    }));
    await renderScreen();
    const user = userEvent.setup();

    await user.press(screen.getByRole('button', { name: '사진·영상 추가' }));
    const tiles = await screen.findAllByRole('button', { name: '사진' });
    await user.press(screen.getByRole('button', { name: '여러 장 선택' }));
    await user.press(tiles[1]);
    expect(screen.getByText('2/2')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: '다음' }));
    // 편집 화면: 편집하지 않고 다음
    expect(await screen.findByRole('button', { name: '텍스트' })).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: '다음' }));

    expect(await screen.findByLabelText('3번째 사진')).toBeOnTheScreen();
    expect(screen.queryByLabelText('4번째 사진')).toBeNull();
    expect(screen.queryByText('사진·영상 선택')).toBeNull();

    await user.press(saveButton());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(uploadFileToUrl).toHaveBeenCalledWith('https://s3.test/put', {
      uri: 'file:///DCIM/a.jpg',
      contentType: 'image/jpeg',
    });
    expect(savedBody().media).toEqual([
      { id: 10, type: 'PHOTO' },
      { id: 11, type: 'VIDEO' },
      { tmpUrl: 'tmp/a.jpg', type: 'PHOTO' },
    ]);
    expect(
      screen.getByText('글을 수정했어요. 사진과 영상은 처리가 끝나면 보여요.'),
    ).toBeOnTheScreen();
  });

  test('미디어가 두 개 이상일 때만 순서 바꾸기 안내를 보인다', async () => {
    await renderScreen();
    expect(screen.getByText('2/4 · 길게 눌러 끌면 순서를 바꿔요')).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: '1번째 사진, 빼기' }));
    expect(screen.getByText('1/4')).toBeOnTheScreen();
    expect(screen.queryByText(/순서를 바꿔요/)).toBeNull();
  });

  test('미디어가 4개면 더하기 칸이 없다', async () => {
    await renderScreen({
      media: [10, 11, 12, 13].map((id) => ({ id, url: 'u', thumbnailUrl: null, type: 'PHOTO' })),
    });

    expect(screen.queryByRole('button', { name: '사진·영상 추가' })).toBeNull();
  });

  test('저장에 실패하면 토스트로 알리고 화면은 그대로 둔다', async () => {
    mockSave.mockRejectedValueOnce(new ApiError(409, 'POST_034', 'processing'));
    await renderScreen();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('제목'), '!');
    await user.press(saveButton());

    expect(
      await screen.findByText(
        '사진이나 영상을 처리하는 중이라 아직 고칠 수 없어요. 잠시 후 다시 시도해 주세요.',
      ),
    ).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('바꾼 것이 있으면 나가기를 막고 버릴지 묻는다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen();
    expect(lastPrevent()[0]).toBe(false);

    await userEvent.setup().type(screen.getByLabelText('제목'), '!');

    await waitFor(() => expect(lastPrevent()[0]).toBe(true));
    const repeat = jest.fn();
    (lastPrevent()[1] as (e: unknown) => void)({ data: { action: { type: 'GO_BACK' } }, repeat });
    expect(alert).toHaveBeenCalledWith('변경사항을 버릴까요?', undefined, expect.any(Array));
    alert.mock.calls[0][2]?.find((button) => button.text === '버리기')?.onPress?.();
    expect(repeat).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });

  test('지금 값을 받지 못하면 에러와 다시 시도를 보인다', async () => {
    mockGet.mockRejectedValueOnce(new ApiError(404, 'POST_002', 'not found'));
    await render(<PostEditScreen postId={7} onClose={onClose} />, { wrapper: Providers });

    expect(
      await screen.findByText('고칠 수 없는 글이에요. 삭제되었을 수 있어요.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeOnTheScreen();
  });
});
