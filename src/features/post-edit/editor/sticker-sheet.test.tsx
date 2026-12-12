import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { StickerSheet } from './sticker-sheet';

beforeAll(() => setupI18n('ko'));

const content = {
  card: [{ label: '거리', value: '10.0', unit: 'km' }],
  distance: { value: '10.0', unit: 'km' },
  distanceText: '42.5 km',
  route: null,
};

test('그릴 수 있는 스티커만 보이고, 누르면 그 스티커를 고른다', async () => {
  const onPick = jest.fn();
  await render(
    <StickerSheet
      styles={['card', 'distance']}
      content={content}
      fonts={null}
      look={{} as never}
      onPick={onPick}
      onCancel={jest.fn()}
      onDone={jest.fn()}
    />,
  );
  const user = userEvent.setup();

  expect(screen.getByRole('button', { name: '기록 카드' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: '큰 거리' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: '경로' })).toBeNull();
  await user.press(screen.getByRole('button', { name: '큰 거리' }));

  expect(onPick).toHaveBeenCalledWith('distance');
});
