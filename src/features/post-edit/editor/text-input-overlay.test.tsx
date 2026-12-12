import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import type { EditorLook } from './edited-photo';
import { TextInputOverlay } from './text-input-overlay';

beforeAll(() => setupI18n('ko'));

const look: EditorLook = {
  textColors: {
    white: 'w',
    black: 'k',
    red: 'r',
    yellow: 'y',
    green: 'g',
    blue: 'b',
  },
  stickerText: 'w',
  stickerShadow: 's',
};

test('색을 바꾸면 입력창을 새로 그려 쓴 글자에도 새 색이 입혀지고, 글자는 그대로 남는다', async () => {
  // iOS(RN 0.88)는 떠 있는 입력창의 글자색 바꾸기를 반영하지 않아 새로 그린다
  const onDone = jest.fn();
  await render(<TextInputOverlay look={look} onDone={onDone} />);
  const user = userEvent.setup();
  const before = screen.getByPlaceholderText('글자 입력');

  await user.type(before, '안녕');
  await user.press(screen.getByRole('button', { name: '노랑' }));

  const after = screen.getByPlaceholderText('글자 입력');
  expect(after).not.toBe(before);
  expect(after).toHaveDisplayValue('안녕');
  expect(after).toHaveStyle({ color: 'y' });
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onDone).toHaveBeenCalledWith('안녕', 'yellow');
});
