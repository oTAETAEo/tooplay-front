import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { INITIAL_EDIT } from './edit-state';
import { FilterSheet } from './filter-sheet';

beforeAll(() => setupI18n('ko'));

const NAMES = ['Normal', 'Fade', 'Fade warm', 'Fade cool', 'Mono', 'Vivid', 'Warm', 'Cool'];

test('필터 여덟 개 중 지금 것이 골라져 있고, 누르면 필터를 바꾼다', async () => {
  const onChange = jest.fn();
  await render(
    <FilterSheet
      image={null}
      state={INITIAL_EDIT}
      onChange={onChange}
      onCancel={jest.fn()}
      onDone={jest.fn()}
    />,
  );
  const user = userEvent.setup();

  for (const name of NAMES) expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Normal' })).toBeSelected();
  await user.press(screen.getByRole('button', { name: 'Mono' }));

  expect(onChange).toHaveBeenCalledWith({ ...INITIAL_EDIT, filter: 'mono' });
});
