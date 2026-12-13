import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import { setupI18n } from '@/shared/i18n';

import { defaultTextStyle } from './edit-state';
import { TextEditorOverlay } from './text-editor-overlay';

beforeAll(() => setupI18n('ko'));
afterEach(() => jest.restoreAllMocks());

const WHITE = '#FFFFFF';

async function renderOverlay(initial?: Parameters<typeof TextEditorOverlay>[0]['initial']) {
  const onDone = jest.fn();
  await render(<TextEditorOverlay initial={initial} frameWidth={400} onDone={onDone} />);
  return { onDone, user: userEvent.setup() };
}

test('처음에는 키보드 탭이 열려 입력창이 키보드를 잡고, 완료하면 앞뒤 공백을 지운 글과 기본 스타일을 넘긴다', async () => {
  const { onDone, user } = await renderOverlay();

  expect(screen.getByRole('button', { name: '키보드' })).toBeSelected();
  const input = screen.getByLabelText('글자 입력');
  expect(input).toHaveProp('autoFocus', true);
  // 글자 크기는 캔버스와 같게 틀 너비의 8%
  expect(input).toHaveStyle({ fontSize: 32, textAlign: 'left', color: WHITE });

  await user.type(input, ' 안녕 ');
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onDone).toHaveBeenCalledWith('안녕', defaultTextStyle(WHITE));
});

test('글꼴 탭은 키보드를 내리고 글꼴 칸을 보이며, 고른 글꼴로 입력창을 다시 그린다', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  const { onDone, user } = await renderOverlay();
  await user.type(screen.getByLabelText('글자 입력'), '라이딩');

  await user.press(screen.getByRole('button', { name: '글꼴' }));
  expect(dismiss).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Classic' })).toBeSelected();
  await user.press(screen.getByRole('button', { name: 'Typewriter' }));

  const input = screen.getByLabelText('글자 입력');
  expect(input).toHaveDisplayValue('라이딩');
  expect(input).toHaveStyle({ fontFamily: 'AmericanTypewriter' });
  // 판을 보는 동안 다시 그려도 키보드를 올리지 않는다
  expect(input).toHaveProp('autoFocus', false);
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onDone).toHaveBeenCalledWith('라이딩', {
    ...defaultTextStyle(WHITE),
    font: 'typewriter',
  });
});

test('색 탭: 색 줄에서 고르면 색이 바뀌고, 색조·채도·밝기 막대가 그 색에 맞춰 움직인다', async () => {
  const { onDone, user } = await renderOverlay();
  await user.type(screen.getByLabelText('글자 입력'), 'a');
  await user.press(screen.getByRole('button', { name: '색' }));
  await user.press(screen.getByRole('button', { name: '빨강' }));

  expect(screen.getByRole('button', { name: '빨강' })).toBeSelected();
  expect(screen.getByRole('adjustable', { name: '색조' })).toHaveAccessibilityValue({ now: 99 });
  expect(screen.getByRole('adjustable', { name: '밝기' })).toHaveAccessibilityValue({ now: 100 });
  expect(screen.getByLabelText('글자 입력')).toHaveStyle({ color: '#FF4858' });

  // 밝기를 낮추면 같은 색조의 어두운 색이 된다
  await fireEvent(screen.getByRole('adjustable', { name: '밝기' }), 'accessibilityAction', {
    nativeEvent: { actionName: 'decrement' },
  });
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onDone).toHaveBeenCalledWith('a', { ...defaultTextStyle(WHITE), color: '#F24454' });
});

test('글자 배경을 켜면 고른 색이 배경이 되고 글자는 읽히는 색이 된다', async () => {
  const { onDone, user } = await renderOverlay({
    text: '안녕',
    style: { ...defaultTextStyle(WHITE), color: '#FFC948' },
  });
  const toggle = screen.getByRole('switch', { name: '글자 배경' });

  await user.press(toggle);
  expect(screen.getByRole('switch', { name: '글자 배경' })).toBeChecked();
  expect(screen.getByLabelText('글자 입력')).toHaveStyle({
    backgroundColor: '#FFC948',
    color: '#000000',
  });
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onDone).toHaveBeenCalledWith('안녕', {
    ...defaultTextStyle(WHITE),
    color: '#FFC948',
    background: true,
  });
});

test('정렬 버튼은 왼쪽 → 오른쪽 → 가운데로 돌며 지금 정렬을 읽어 준다', async () => {
  const { user } = await renderOverlay();
  const align = () => screen.getByRole('button', { name: '정렬' });

  expect(align()).toHaveAccessibilityValue({ text: '왼쪽 정렬' });
  await user.press(align());
  expect(align()).toHaveAccessibilityValue({ text: '오른쪽 정렬' });
  expect(screen.getByLabelText('글자 입력')).toHaveStyle({ textAlign: 'right' });
  await user.press(align());
  expect(align()).toHaveAccessibilityValue({ text: '가운데 정렬' });
});

test('왼쪽 막대로 글자 크기를 바꾸면 입력창 글자도 커진다', async () => {
  const { onDone, user } = await renderOverlay();
  await user.type(screen.getByLabelText('글자 입력'), 'a');
  const slider = screen.getByRole('adjustable', { name: '글자 크기' });

  expect(slider).toHaveAccessibilityValue({ min: 50, max: 300, now: 100 });
  await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(screen.getByLabelText('글자 입력')).toHaveStyle({ fontSize: 32 * 1.125 });
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onDone).toHaveBeenCalledWith('a', { ...defaultTextStyle(WHITE), size: 1.125 });
});
