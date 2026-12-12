import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';

import { setupI18n } from '@/shared/i18n';

import { AdjustSheet } from './adjust-sheet';
import { INITIAL_EDIT, type EditState } from './edit-state';

beforeAll(() => setupI18n('ko'));

const onCancel = jest.fn();
const onDone = jest.fn();
const changes = jest.fn();

function Harness({ initial = INITIAL_EDIT }: { initial?: EditState }) {
  const [state, setState] = useState(initial);
  return (
    <AdjustSheet
      state={state}
      onChange={(next) => {
        changes(next);
        setState(next);
      }}
      onCancel={onCancel}
      onDone={onDone}
    />
  );
}

beforeEach(() => jest.clearAllMocks());

const increment = (name: string) =>
  fireEvent(screen.getByRole('adjustable', { name }), 'accessibilityAction', {
    nativeEvent: { actionName: 'increment' },
  });

test('도구 여섯 개를 보이고, 누르면 슬라이더로 값을 바꾼다', async () => {
  await render(<Harness />);
  const user = userEvent.setup();

  for (const name of ['조정', '조도', '밝기', '대비', '채도', '따뜻함']) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen();
  }
  await user.press(screen.getByRole('button', { name: '밝기' }));
  await increment('밝기');

  expect(changes).toHaveBeenLastCalledWith({
    ...INITIAL_EDIT,
    adjust: { ...INITIAL_EDIT.adjust, brightness: 10 },
  });
});

test('도구 화면의 취소는 그 도구를 연 때 값으로 되돌리고 목록으로 간다', async () => {
  await render(<Harness />);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '대비' }));
  await increment('대비');
  await user.press(screen.getByRole('button', { name: '취소' }));

  expect(changes).toHaveBeenLastCalledWith(INITIAL_EDIT);
  expect(screen.getByRole('button', { name: '조도' })).toBeOnTheScreen();
  expect(onCancel).not.toHaveBeenCalled();
});

test('도구 화면의 완료는 값을 남기고 목록으로, 목록의 완료와 취소는 시트를 닫는다', async () => {
  await render(<Harness />);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '채도' }));
  await increment('채도');
  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(changes).toHaveBeenCalledTimes(1);

  await user.press(screen.getByRole('button', { name: '완료' }));
  expect(onDone).toHaveBeenCalled();
  await user.press(screen.getByRole('button', { name: '취소' }));
  expect(onCancel).toHaveBeenCalled();
});

test('조정은 기울기 슬라이더와 90° 돌리기를 보인다', async () => {
  await render(<Harness />);
  const user = userEvent.setup();

  await user.press(screen.getByRole('button', { name: '조정' }));
  expect(screen.getByRole('adjustable', { name: '조정' })).toHaveAccessibilityValue({
    min: -45,
    max: 45,
    now: 0,
  });
  await user.press(screen.getByRole('button', { name: '90° 돌리기' }));

  expect(changes).toHaveBeenLastCalledWith(expect.objectContaining({ rotate90: 3 }));
});

test('조도는 0부터 100까지다', async () => {
  await render(<Harness />);
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: '조도' }));
  expect(screen.getByRole('adjustable', { name: '조도' })).toHaveAccessibilityValue({
    min: 0,
    max: 100,
    now: 0,
  });
});
