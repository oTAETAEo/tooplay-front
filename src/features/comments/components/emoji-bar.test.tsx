import { render, screen, userEvent } from '@testing-library/react-native';

import { EmojiBar, QUICK_EMOJIS } from './emoji-bar';

describe('EmojiBar', () => {
  test('시안의 이모지 8개를 순서대로 보여 준다', async () => {
    await render(<EmojiBar onPick={jest.fn()} />);

    expect(QUICK_EMOJIS).toEqual(['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂']);
    for (const emoji of QUICK_EMOJIS) expect(screen.getByText(emoji)).toBeOnTheScreen();
  });

  test('이모지를 누르면 그 이모지로 onPick을 부른다', async () => {
    const onPick = jest.fn();
    await render(<EmojiBar onPick={onPick} />);

    await userEvent.press(screen.getByText('🔥'));

    expect(onPick).toHaveBeenCalledWith('🔥');
  });
});
