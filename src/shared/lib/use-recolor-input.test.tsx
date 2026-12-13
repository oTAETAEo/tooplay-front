import { fireEvent, render, screen } from '@testing-library/react-native';
import { TextInput } from 'react-native';

import { useRecolorInput } from './use-recolor-input';

const focus = jest.fn();
const mounted: unknown[] = [];

function Field({ color }: { color: string }) {
  const recolor = useRecolorInput(color);
  return (
    <TextInput
      testID="field"
      key={recolor.key}
      ref={(node) => {
        if (node) {
          mounted.push(node);
          node.focus = focus;
        }
        recolor.setInput(node);
      }}
      onFocus={recolor.onFocus}
      onBlur={recolor.onBlur}
      multiline
      defaultValue="본문"
      style={{ color }}
    />
  );
}

beforeEach(() => {
  focus.mockClear();
  mounted.length = 0;
});

test('글자색이 바뀌면 입력창을 새로 만든다', async () => {
  const { rerender } = await render(<Field color="#000" />);
  const before = screen.getByTestId('field');

  await rerender(<Field color="#fff" />);

  expect(before).not.toBeOnTheScreen();
  expect(screen.getByTestId('field')).toBeOnTheScreen();
});

test('글자색이 그대로면 다시 그려도 입력창을 그대로 둔다', async () => {
  const { rerender } = await render(<Field color="#000" />);
  const before = screen.getByTestId('field');

  await rerender(<Field color="#000" />);

  expect(before).toBeOnTheScreen();
});

test('쓰던 중에 글자색이 바뀌면 새 입력창이 이어서 포커스를 받는다', async () => {
  const { rerender } = await render(<Field color="#000" />);
  await fireEvent(screen.getByTestId('field'), 'focus');

  await rerender(<Field color="#fff" />);

  expect(mounted).toHaveLength(2);
  expect(focus).toHaveBeenCalledTimes(1);
  expect(focus.mock.contexts[0]).toBe(mounted[1]);
});

test('쓰고 있지 않았으면 글자색이 바뀌어도 포커스를 주지 않는다', async () => {
  const { rerender } = await render(<Field color="#000" />);
  const input = screen.getByTestId('field');
  await fireEvent(input, 'focus');
  await fireEvent(input, 'blur');

  await rerender(<Field color="#fff" />);

  expect(focus).not.toHaveBeenCalled();
});
