import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { setupI18n } from '@/shared/i18n';

import type { PickedMedia } from '../types';
import { MediaFlow } from './media-flow';

const mockA: PickedMedia = {
  type: 'PHOTO',
  uri: 'file:///a.jpg',
  fileName: 'a.jpg',
  contentType: 'image/jpeg',
  contentLength: 1,
};
const mockAsset = { id: 'a', uri: 'ph://a', type: 'image' as const, duration: 0, creationTime: 0 };
const mockPickProps = jest.fn();
const mockEditorProps = jest.fn();

jest.mock('./pick-step', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    PickStep: (props: {
      onNext: (picked: PickedMedia[], selection: unknown) => void;
      onClose: () => void;
    }) => {
      mockPickProps(props);
      const { scheme } = jest.requireActual('@/shared/theme').useTheme();
      return (
        <>
          <Text>고르기 단계</Text>
          <Text>{`고르기 테마 ${scheme}`}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onNext([mockA], { selected: [mockAsset], previewId: 'a' })}
          >
            <Text>고르기 다음</Text>
          </Pressable>
        </>
      );
    },
  };
});
jest.mock('../editor/editor-step', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    EditorStep: (props: {
      onBack: () => void;
      onAddMore: () => void;
      onDone: (picked: PickedMedia[]) => void;
      onEditsChange: (edits: unknown) => void;
    }) => {
      mockEditorProps(props);
      const { scheme } = jest.requireActual('@/shared/theme').useTheme();
      return (
        <>
          <Text>편집 단계</Text>
          <Text>{`편집 테마 ${scheme}`}</Text>
          <Pressable accessibilityRole="button" onPress={props.onAddMore}>
            <Text>편집 더하기</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={props.onBack}>
            <Text>편집 닫기</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onEditsChange({ [mockA.uri]: { filter: 'mono' } })}
          >
            <Text>편집하기</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => props.onDone([mockA])}>
            <Text>편집 다음</Text>
          </Pressable>
        </>
      );
    },
  };
});

const onClose = jest.fn();
const onDone = jest.fn();
async function renderFlow() {
  await render(<MediaFlow visible remaining={3} postId={7} onClose={onClose} onDone={onDone} />);
}

beforeAll(() => setupI18n('ko'));
beforeEach(() => jest.clearAllMocks());

test('고르기 → 다음 → 편집 → 다음이면 onDone으로 넘긴다', async () => {
  await renderFlow();
  const user = userEvent.setup();

  expect(screen.getByText('고르기 단계')).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: '고르기 다음' }));
  expect(screen.getByText('편집 단계')).toBeOnTheScreen();
  expect(mockEditorProps).toHaveBeenLastCalledWith(
    expect.objectContaining({ items: [mockA], postId: 7, canAddMore: true }),
  );

  await user.press(screen.getByRole('button', { name: '편집 다음' }));
  expect(onDone).toHaveBeenCalledWith([mockA]);
});

test('편집의 +는 앞서 고른 것과 편집을 남기고 여러 장 고르기로 돌아간다', async () => {
  await renderFlow();
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '고르기 다음' }));
  await user.press(screen.getByRole('button', { name: '편집하기' }));
  await user.press(screen.getByRole('button', { name: '편집 더하기' }));

  expect(mockPickProps).toHaveBeenLastCalledWith(
    expect.objectContaining({
      initialSelection: { selected: [mockAsset], previewId: 'a' },
      initialMultiple: true,
    }),
  );
  await user.press(screen.getByRole('button', { name: '고르기 다음' }));
  expect(mockEditorProps).toHaveBeenLastCalledWith(
    expect.objectContaining({ edits: { [mockA.uri]: { filter: 'mono' } } }),
  );
});

test('편집의 닫기는 편집을 버리고 고르기로 돌아간다', async () => {
  await renderFlow();
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '고르기 다음' }));
  await user.press(screen.getByRole('button', { name: '편집하기' }));
  await user.press(screen.getByRole('button', { name: '편집 닫기' }));
  expect(screen.getByText('고르기 단계')).toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: '고르기 다음' }));
  expect(mockEditorProps).toHaveBeenLastCalledWith(expect.objectContaining({ edits: {} }));
});

const lastPickProps = () => mockPickProps.mock.lastCall?.[0] as { onClose: () => void };
const androidBack = () => fireEvent(screen.getByTestId('media-flow'), 'requestClose');

test('+ 뒤 고르기의 닫기는 편집으로 돌아가고 편집을 남긴다(흐름을 닫지 않는다)', async () => {
  await renderFlow();
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '고르기 다음' }));
  await user.press(screen.getByRole('button', { name: '편집하기' }));
  await user.press(screen.getByRole('button', { name: '편집 더하기' }));
  await act(() => lastPickProps().onClose());

  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByText('편집 단계')).toBeOnTheScreen();
  expect(mockEditorProps).toHaveBeenLastCalledWith(
    expect.objectContaining({ items: [mockA], edits: { [mockA.uri]: { filter: 'mono' } } }),
  );
});

describe('Android 뒤로', () => {
  test('처음 고르기에서는 흐름을 닫는다', async () => {
    await renderFlow();
    await androidBack();
    expect(onClose).toHaveBeenCalled();
  });

  test('+ 뒤 고르기에서는 편집으로 돌아간다', async () => {
    await renderFlow();
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: '고르기 다음' }));
    await user.press(screen.getByRole('button', { name: '편집 더하기' }));

    await androidBack();

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('편집 단계')).toBeOnTheScreen();
  });

  test('편집한 것이 있으면 버릴지 묻고, 버리면 고르기로 돌아간다', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    await renderFlow();
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: '고르기 다음' }));
    await user.press(screen.getByRole('button', { name: '편집하기' }));

    await androidBack();

    expect(onClose).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(
      '편집한 내용을 버릴까요?',
      expect.any(String),
      expect.any(Array),
    );
    const buttons = alert.mock.lastCall?.[2] as { style?: string; onPress?: () => void }[];
    await act(() => buttons.find((b) => b.style === 'destructive')?.onPress?.());
    expect(screen.getByText('고르기 단계')).toBeOnTheScreen();
  });
});

test('고르기 화면은 라이트 모드에서도 어두운 테마로 그린다(인스타그램처럼)', async () => {
  jest.spyOn(jest.requireActual('react-native'), 'useColorScheme').mockReturnValue('light');
  await renderFlow();
  expect(screen.getByText('고르기 테마 dark')).toBeOnTheScreen();
});

test('편집 화면도 라이트 모드에서 어두운 테마로 그려 상태 표시줄 글자가 밝게 나온다', async () => {
  jest.spyOn(jest.requireActual('react-native'), 'useColorScheme').mockReturnValue('light');
  const user = userEvent.setup();
  await renderFlow();
  await user.press(screen.getByRole('button', { name: '고르기 다음' }));
  expect(screen.getByText('편집 테마 dark')).toBeOnTheScreen();
});
