import { fireEvent, render, screen } from '@testing-library/react-native';

import { ValueSlider } from './value-slider';

test('조절 가능한 값으로 읽히고, 접근성 증가·감소는 10씩 범위 안에서 바꾼다', async () => {
  const onChange = jest.fn();
  await render(<ValueSlider label="밝기" value={95} min={-100} max={100} onChange={onChange} />);
  const slider = screen.getByRole('adjustable', { name: '밝기' });

  expect(slider).toHaveAccessibilityValue({ min: -100, max: 100, now: 95 });
  await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(onChange).toHaveBeenLastCalledWith(100);
  await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  expect(onChange).toHaveBeenLastCalledWith(85);
});

test('지금 값을 숫자로 보인다', async () => {
  await render(<ValueSlider label="대비" value={-30} min={-100} max={100} onChange={jest.fn()} />);
  expect(screen.getByText('-30')).toBeOnTheScreen();
});
