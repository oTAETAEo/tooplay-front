import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import { setupI18n } from '@/shared/i18n';
import { ToastProvider } from '@/shared/ui';

import { getPostWorkout } from '../api';
import type { PickedMedia } from '../types';
import {
  INITIAL_EDIT,
  defaultTextStyle,
  type EditCrop,
  type EditState,
  type LayerTransform,
} from './edit-state';
import { EditorStep } from './editor-step';
import { renderEditedPhoto } from './render-photo';
import { loadWorkingImage, readSkiaImage } from './skia-photo';

// 제스처는 테스트에서 돌지 않아, 캔버스·손잡이가 받은 콜백을 잡아 두고 직접 부른다
const mockCanvasProps: { onCropChange?: (update: (crop: EditCrop) => EditCrop) => void } = {};
const mockHandleProps: Record<string, { onChange: (patch: Partial<LayerTransform>) => void }> = {};
jest.mock('./editor-canvas', () => {
  const { View } = jest.requireActual('react-native');
  return {
    EditorCanvas: (props: {
      children?: (frame: object) => ReactNode;
      onCropChange: (update: (crop: EditCrop) => EditCrop) => void;
    }) => {
      mockCanvasProps.onCropChange = props.onCropChange;
      return <View testID="editor-canvas">{props.children?.({ width: 300, height: 300 })}</View>;
    },
  };
});
jest.mock('./layer-handle', () => {
  const actual = jest.requireActual('./layer-handle');
  return {
    ...actual,
    LayerHandle: (props: {
      layer: { id: string };
      onChange: (patch: Partial<LayerTransform>) => void;
    }) => {
      mockHandleProps[props.layer.id] = props;
      return <actual.LayerHandle {...props} />;
    },
  };
});
jest.mock('./use-editor-assets', () => ({
  ...jest.requireActual('./use-editor-assets'),
  useWorkingImage: () => ({ image: { width: () => 100, height: () => 100 }, isError: false }),
  useEditorFonts: () => ({ bold: {}, regular: {} }),
}));
jest.mock('./skia-photo', () => ({
  loadWorkingImage: jest.fn(),
  readSkiaImage: jest.fn(),
}));
jest.mock('./render-photo', () => ({ renderEditedPhoto: jest.fn() }));
jest.mock('../api', () => ({ getPostWorkout: jest.fn() }));

const photo = (name: string): PickedMedia => ({
  type: 'PHOTO',
  uri: `file:///DCIM/${name}.jpg`,
  fileName: `${name}.jpg`,
  contentType: 'image/jpeg',
  contentLength: 100,
  previewUri: `ph://${name}`,
});
const video: PickedMedia = {
  type: 'VIDEO',
  uri: 'file:///DCIM/v.mov',
  fileName: 'v.mov',
  contentType: 'video/quicktime',
  contentLength: 100,
};
const mono: EditState = { ...INITIAL_EDIT, filter: 'mono' };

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

const onBack = jest.fn();
const onAddMore = jest.fn();
const onDone = jest.fn();
const onEditsChange = jest.fn();
async function renderEditor(items: PickedMedia[], edits: Record<string, EditState> = {}) {
  await render(
    <EditorStep
      items={items}
      edits={edits}
      onEditsChange={onEditsChange}
      postId={7}
      canAddMore
      onBack={onBack}
      onAddMore={onAddMore}
      onDone={onDone}
    />,
    { wrapper: Providers },
  );
  // 운동 기록(오버레이를 켤지)을 받을 때까지 기다린다
  await waitFor(() => expect(getPostWorkout).toHaveBeenCalledWith(7));
  await act(async () => {});
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getPostWorkout).mockResolvedValue({
    type: 'Cycling',
    distanceKm: 10,
    movingTimeSec: 1000,
    elevGainM: 50,
    avgPaceMinPerKm: null,
    route: null,
  });
  jest
    .mocked(loadWorkingImage)
    .mockImplementation(async (uri) => ({ uri: `${uri}.work.jpg`, width: 100, height: 100 }));
  jest.mocked(readSkiaImage).mockResolvedValue({} as never);
});
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

const TOOLS = ['텍스트', '오버레이', '필터', '수정', '비율'];

test('도구 다섯 개와 썸네일을 보인다', async () => {
  await renderEditor([photo('a'), photo('b')]);

  for (const name of TOOLS) {
    expect(screen.getByRole('button', { name })).toBeEnabled();
  }
  expect(screen.getByRole('button', { name: '1번째 사진' })).toBeSelected();
  expect(screen.getByTestId('editor-canvas')).toBeOnTheScreen();
});

test('썸네일을 누르면 지금 사진이 바뀐다', async () => {
  await renderEditor([photo('a'), photo('b')]);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '2번째 사진' }));

  expect(screen.getByRole('button', { name: '2번째 사진' })).toBeSelected();
  expect(screen.getByRole('button', { name: '1번째 사진' })).not.toBeSelected();
});

test('영상이면 도구를 모두 끈다', async () => {
  await renderEditor([video]);

  for (const name of TOOLS) {
    expect(screen.getByRole('button', { name })).toBeDisabled();
  }
  expect(screen.getByText('영상은 아직 편집할 수 없어요.')).toBeOnTheScreen();
});

test('편집한 사진 썸네일에는 편집함 표시가 있다', async () => {
  const a = photo('a');
  await renderEditor([a, photo('b')], { [a.uri]: mono });

  expect(screen.getByRole('button', { name: '1번째 사진' })).toHaveAccessibilityValue({
    text: '편집함',
  });
});

test('+를 누르면 더 고르러 간다', async () => {
  await renderEditor([photo('a')]);
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: '사진·영상 더 고르기' }));
  expect(onAddMore).toHaveBeenCalled();
});

test('편집하지 않았으면 닫기를 누르면 바로 돌아간다', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  await renderEditor([photo('a')]);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '닫기' }));

  expect(alert).not.toHaveBeenCalled();
  expect(onBack).toHaveBeenCalled();
});

test('편집했으면 닫기를 누르면 버릴지 묻고, 버리기를 누르면 돌아간다', async () => {
  const alert = jest.spyOn(Alert, 'alert');
  const a = photo('a');
  await renderEditor([a], { [a.uri]: mono });
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '닫기' }));

  expect(alert).toHaveBeenCalledWith(
    '편집한 내용을 버릴까요?',
    expect.any(String),
    expect.any(Array),
  );
  expect(onBack).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0][2]!;
  buttons.find((button) => button.style === 'destructive')!.onPress!();
  expect(onBack).toHaveBeenCalled();
});

test('다음을 누르면 편집한 사진만 새로 그려 순서대로 넘긴다', async () => {
  const a = photo('a');
  const b = photo('b');
  const rendered = { ...photo('edited'), uri: 'file:///cache/edited.jpg' };
  jest.mocked(renderEditedPhoto).mockResolvedValueOnce(rendered);
  await renderEditor([a, b, video], { [b.uri]: mono });
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '다음' }));

  await waitFor(() => expect(onDone).toHaveBeenCalledWith([a, rendered, video]));
  expect(loadWorkingImage).toHaveBeenCalledWith(b.uri);
  expect(readSkiaImage).toHaveBeenCalledWith(`${b.uri}.work.jpg`);
  expect(renderEditedPhoto).toHaveBeenCalledTimes(1);
  expect(jest.mocked(renderEditedPhoto).mock.calls[0][0].state).toEqual(mono);
});

test('결과 사진을 만들지 못하면 알리고 머문다', async () => {
  const b = photo('b');
  jest.mocked(renderEditedPhoto).mockRejectedValueOnce(new Error('encode'));
  await renderEditor([b], { [b.uri]: mono });
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '다음' }));

  expect(await screen.findByText('사진을 만들지 못했어요. 다시 시도해 주세요.')).toBeOnTheScreen();
  expect(onDone).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: '다음' })).toBeEnabled();
});

test('도구를 누르면 시트가 열려 도구 줄을 가리고, 고르면 지금 사진의 편집을 바꾼다', async () => {
  const a = photo('a');
  await renderEditor([a]);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '비율' }));
  expect(screen.queryByRole('button', { name: '텍스트' })).toBeNull();
  await user.press(screen.getByRole('button', { name: '1:1' }));

  expect(onEditsChange).toHaveBeenLastCalledWith({ [a.uri]: { ...INITIAL_EDIT, ratio: '1:1' } });
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(screen.getByRole('button', { name: '텍스트' })).toBeOnTheScreen();
});

test('시트의 취소는 시트를 연 때 편집으로 되돌린다', async () => {
  const a = photo('a');
  await renderEditor([a], { [a.uri]: mono });
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '필터' }));
  await user.press(screen.getByRole('button', { name: 'Vivid' }));
  await user.press(screen.getByRole('button', { name: '취소' }));

  expect(onEditsChange).toHaveBeenLastCalledWith({ [a.uri]: mono });
  expect(screen.getByRole('button', { name: '필터' })).toBeOnTheScreen();
});

const center = { x: 0.5, y: 0.5, scale: 1, rotation: 0 };
const hello = {
  id: 't1',
  kind: 'text' as const,
  text: '안녕',
  style: defaultTextStyle('#FFFFFF'),
  transform: center,
};

test('텍스트: 글자와 색을 고르고 완료하면 사진 가운데에 글자를 놓는다', async () => {
  const a = photo('a');
  await renderEditor([a]);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '텍스트' }));
  await user.type(screen.getByLabelText('글자 입력'), '오늘 라이딩');
  await user.press(screen.getByRole('button', { name: '색' }));
  await user.press(screen.getByRole('button', { name: '노랑' }));
  await user.press(screen.getByRole('button', { name: '완료' }));

  expect(onEditsChange).toHaveBeenLastCalledWith({
    [a.uri]: {
      ...INITIAL_EDIT,
      layers: [
        {
          id: expect.any(String),
          kind: 'text',
          text: '오늘 라이딩',
          style: { ...defaultTextStyle('#FFFFFF'), color: '#FFC948' },
          transform: center,
        },
      ],
    },
  });
  expect(screen.queryByLabelText('글자 입력')).toBeNull();
});

test('텍스트: 비워 두고 완료하면 아무것도 놓지 않는다', async () => {
  await renderEditor([photo('a')]);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '텍스트' }));
  await user.press(screen.getByRole('button', { name: '완료' }));

  expect(onEditsChange).not.toHaveBeenCalled();
});

test('놓인 글자는 고치기로 다시 열고, 지우기로 뺀다', async () => {
  const a = photo('a');
  await renderEditor([a], { [a.uri]: { ...INITIAL_EDIT, layers: [hello] } });
  const user = userEvent.setup();
  const layer = screen.getByLabelText('글자: 안녕');

  await fireEvent(layer, 'accessibilityAction', { nativeEvent: { actionName: 'edit' } });
  const input = screen.getByLabelText('글자 입력');
  expect(input).toHaveDisplayValue('안녕');
  await user.clear(input);
  await user.type(input, '반가워');
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onEditsChange).toHaveBeenLastCalledWith({
    [a.uri]: { ...INITIAL_EDIT, layers: [{ ...hello, text: '반가워' }] },
  });

  await fireEvent(screen.getByLabelText('글자: 안녕'), 'accessibilityAction', {
    nativeEvent: { actionName: 'remove' },
  });
  expect(onEditsChange).toHaveBeenLastCalledWith({ [a.uri]: { ...INITIAL_EDIT, layers: [] } });
});

test('오버레이: 운동 기록 스티커를 고르면 사진 가운데에 놓고 시트를 닫는다', async () => {
  const a = photo('a');
  await renderEditor([a]);
  const user = userEvent.setup();

  // 운동 기록을 받아야 켜진다
  await waitFor(() => expect(screen.getByRole('button', { name: '오버레이' })).toBeEnabled());
  await user.press(screen.getByRole('button', { name: '오버레이' }));
  // 이 글은 경로가 없어 경로 스티커가 없다
  expect(screen.queryByRole('button', { name: '경로' })).toBeNull();
  await user.press(screen.getByRole('button', { name: '기록 카드' }));

  expect(onEditsChange).toHaveBeenLastCalledWith({
    [a.uri]: {
      ...INITIAL_EDIT,
      layers: [{ id: expect.any(String), kind: 'sticker', style: 'card', transform: center }],
    },
  });
  expect(screen.getByRole('button', { name: '오버레이' })).toBeOnTheScreen();
});

test('운동 기록을 받지 못하면 오버레이를 끈다', async () => {
  jest.mocked(getPostWorkout).mockRejectedValue(new Error('network'));
  await renderEditor([photo('a')]);

  await waitFor(() => expect(screen.getByRole('button', { name: '오버레이' })).toBeDisabled());
  expect(screen.getByRole('button', { name: '텍스트' })).toBeEnabled();
});

describe('같이 도는 제스처', () => {
  // 두 손가락 확대·회전은 다시 그리기 전에 콜백이 잇달아 온다. 각자 바꾼 값만 보내 서로 덮어쓰지 않아야 한다
  test('글자 손잡이: 확대와 회전이 한꺼번에 와도 둘 다 남는다', async () => {
    const a = photo('a');
    await renderEditor([a], { [a.uri]: { ...INITIAL_EDIT, layers: [hello] } });

    await act(async () => {
      mockHandleProps.t1.onChange({ scale: 2 });
      mockHandleProps.t1.onChange({ rotation: 0.5 });
    });

    expect(onEditsChange).toHaveBeenLastCalledWith({
      [a.uri]: {
        ...INITIAL_EDIT,
        layers: [{ ...hello, transform: { ...center, scale: 2, rotation: 0.5 } }],
      },
    });
  });

  test('캔버스: 이동과 확대가 한꺼번에 와도 둘 다 남는다', async () => {
    const a = photo('a');
    await renderEditor([a]);

    await act(async () => {
      mockCanvasProps.onCropChange?.((crop) => ({ ...crop, x: 0.1 }));
      mockCanvasProps.onCropChange?.((crop) => ({ ...crop, scale: 2 }));
    });

    expect(onEditsChange).toHaveBeenLastCalledWith({
      [a.uri]: { ...INITIAL_EDIT, crop: { x: 0.1, y: 0, scale: 2 } },
    });
  });
});

test('결과 사진을 만드는 동안에는 닫기·도구·사진 고르기·더 고르기를 막는다', async () => {
  // 만드는 중에 버리거나 고치면, 버린 편집이 넘어가거나 고친 것이 결과에서 빠진다
  const a = photo('a');
  const b = photo('b');
  jest.mocked(renderEditedPhoto).mockReturnValueOnce(new Promise(() => {}));
  await renderEditor([a, b], { [a.uri]: mono });
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '다음' }));

  await waitFor(() => expect(screen.getByRole('button', { name: '닫기' })).toBeDisabled());
  expect(screen.getByRole('button', { name: '필터' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '2번째 사진' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '사진·영상 더 고르기' })).toBeDisabled();
});
