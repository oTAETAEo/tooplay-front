import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';

import { INITIAL_EDIT } from './edit-state';
import { RatioSheet } from './ratio-sheet';

beforeAll(() => setupI18n('ko'));

const moved = { ...INITIAL_EDIT, crop: { x: 0.2, y: 0.1, scale: 2 } };

test('비율 네 개 중 지금 것이 골라져 있고, 누르면 비율을 바꾸고 자르기를 처음으로 되돌린다', async () => {
  const onChange = jest.fn();
  await render(
    <RatioSheet state={moved} onChange={onChange} onCancel={jest.fn()} onDone={jest.fn()} />,
  );
  const user = userEvent.setup();

  expect(screen.getByRole('button', { name: '원본' })).toBeSelected();
  for (const name of ['1:1', '4:5', '16:9']) {
    expect(screen.getByRole('button', { name })).not.toBeSelected();
  }
  await user.press(screen.getByRole('button', { name: '1:1' }));

  expect(onChange).toHaveBeenCalledWith({ ...moved, ratio: '1:1', crop: INITIAL_EDIT.crop });
});

test('취소와 완료', async () => {
  const onCancel = jest.fn();
  const onDone = jest.fn();
  await render(
    <RatioSheet state={INITIAL_EDIT} onChange={jest.fn()} onCancel={onCancel} onDone={onDone} />,
  );
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '취소' }));
  await user.press(screen.getByRole('button', { name: '완료' }));

  expect(onCancel).toHaveBeenCalled();
  expect(onDone).toHaveBeenCalled();
});
