import { render, screen, userEvent } from '@testing-library/react-native';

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
      return (
        <>
          <Text>고르기 단계</Text>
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
      return (
        <>
          <Text>편집 단계</Text>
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
