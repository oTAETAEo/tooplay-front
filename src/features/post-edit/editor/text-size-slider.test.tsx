import { act, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import {
  TEXT_SIZE_SLIDER_OPEN_MS,
  TEXT_SIZE_SLIDER_RELEASE_MS,
  TEXT_SIZE_SLIDER_SHIFT,
  TextSizeSlider,
} from './text-size-slider';

// jest.setup.ts는 GestureDetector를 자식만 그리게 바꿔 두었다. 이 파일은 막대의 끌기를 받아 두고 직접 부른다
type Handlers = {
  onBegin: (event: { y: number }) => void;
  onUpdate: (event: { y: number }) => void;
  onFinalize: () => void;
};
let drag: Handlers | undefined;
jest.mock('react-native-gesture-handler', () => ({
  ...jest.requireActual('react-native-gesture-handler'),
  GestureDetector: ({
    gesture,
    children,
  }: {
    gesture: { handlers: Handlers };
    children: ReactNode;
  }) => {
    drag = gesture.handlers;
    return children;
  },
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const slider = () => screen.getByRole('adjustable', { name: '글자 크기' });
const expanded = { transform: [{ translateX: TEXT_SIZE_SLIDER_SHIFT }] };
const tucked = { transform: [{ translateX: 0 }] };

function renderSlider(collapseKey = '') {
  const onChange = jest.fn();
  const view = (key: string) => (
    <TextSizeSlider label="글자 크기" size={1} onChange={onChange} collapseKey={key} />
  );
  return { onChange, view, rendered: render(view(collapseKey)) };
}

test('처음에는 다 보이다가 잠시 지나면 왼쪽에 붙는다', async () => {
  await renderSlider().rendered;
  expect(slider()).toHaveStyle(expanded);

  await act(() => jest.advanceTimersByTime(TEXT_SIZE_SLIDER_OPEN_MS));
  expect(slider()).toHaveStyle(tucked);
});

test('글자를 치면(collapseKey가 바뀌면) 바로 왼쪽에 붙는다', async () => {
  const { view, rendered } = renderSlider('');
  await rendered;
  await screen.rerender(view('a'));
  expect(slider()).toHaveStyle(tucked);
});

test('만지면 다시 다 보이고, 손을 떼고 잠시 지나면 붙는다', async () => {
  const { view, onChange, rendered } = renderSlider('');
  await rendered;
  await screen.rerender(view('a'));
  expect(slider()).toHaveStyle(tucked);

  await act(() => drag?.onBegin({ y: 0 }));
  expect(slider()).toHaveStyle(expanded);
  // 위 끝은 가장 큰 글자
  expect(onChange).toHaveBeenLastCalledWith(3);

  await act(() => drag?.onFinalize());
  expect(slider()).toHaveStyle(expanded);
  await act(() => jest.advanceTimersByTime(TEXT_SIZE_SLIDER_RELEASE_MS));
  expect(slider()).toHaveStyle(tucked);
});
