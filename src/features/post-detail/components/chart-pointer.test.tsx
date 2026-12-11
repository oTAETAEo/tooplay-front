import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ChartPointer, pointerIndexAt } from './chart-pointer';

function touch(x: number, y = 50) {
  return { nativeEvent: { locationX: x, locationY: y, pageX: x, pageY: y } };
}

async function renderPointer(index: number | null = null) {
  const onIndexChange = jest.fn();
  await render(
    <ChartPointer
      count={5}
      width={200}
      height={100}
      color="red"
      yAt={() => 50}
      index={index}
      onIndexChange={onIndexChange}
    />,
  );
  return { area: screen.getByTestId('chart-pointer'), onIndexChange };
}

describe('pointerIndexAt', () => {
  test('손가락 가로 위치에서 가장 가까운 점, 양 끝 밖이면 끝 점', () => {
    // 점 5개가 폭 200에 50 간격으로 놓인다
    expect(pointerIndexAt(0, 5, 200)).toBe(0);
    expect(pointerIndexAt(60, 5, 200)).toBe(1);
    expect(pointerIndexAt(80, 5, 200)).toBe(2);
    expect(pointerIndexAt(-10, 5, 200)).toBe(0);
    expect(pointerIndexAt(500, 5, 200)).toBe(4);
    expect(pointerIndexAt(30, 1, 200)).toBe(0);
  });
});

describe('ChartPointer', () => {
  afterEach(() => jest.useRealTimers());

  test('옆으로 끌기 시작하면 기다리지 않고 바로 가까운 점을 알리고, 점이 바뀔 때만 다시 알린다', async () => {
    const { area, onIndexChange } = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(10));
    expect(onIndexChange).not.toHaveBeenCalled();
    await fireEvent(area, 'responderMove', touch(55));
    await fireEvent(area, 'responderMove', touch(58));
    await fireEvent(area, 'responderMove', touch(190));
    expect(onIndexChange.mock.calls).toEqual([[1], [4]]);
  });

  test('위아래로 끌면 화면 스크롤이니 값을 알리지 않고 스크롤에 넘겨준다', async () => {
    const { area, onIndexChange } = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(100, 50));
    await fireEvent(area, 'responderMove', touch(103, 80));
    expect(onIndexChange).not.toHaveBeenCalled();
    expect(area.props.onResponderTerminationRequest()).toBe(true);
  });

  test('누른 채 잠깐 기다리면 그 자리 점을 알리고, 그 뒤로는 화면 스크롤에 넘기지 않는다', async () => {
    jest.useFakeTimers();
    const { area, onIndexChange } = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(100));
    await act(() => jest.advanceTimersByTime(150));
    expect(onIndexChange).toHaveBeenLastCalledWith(2);
    expect(area.props.onResponderTerminationRequest()).toBe(false);
  });

  test('손을 떼면 null을 알린다', async () => {
    const { area, onIndexChange } = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(10));
    await fireEvent(area, 'responderMove', touch(60));
    await fireEvent(area, 'responderRelease', touch(60));
    expect(onIndexChange).toHaveBeenLastCalledWith(null);
  });

  test('받은 점 번호가 있을 때만 세로선과 점을 그린다', async () => {
    await renderPointer(null);
    expect(screen.queryByTestId('chart-pointer-dot')).toBeNull();

    await renderPointer(2);
    expect(screen.getByTestId('chart-pointer-dot')).toHaveStyle({ left: 100 - 4, top: 50 - 4 });
  });
});
