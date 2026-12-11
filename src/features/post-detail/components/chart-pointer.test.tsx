import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ChartPointer, pointerIndexAt } from './chart-pointer';

function touch(x: number, y = 50) {
  return { nativeEvent: { locationX: x, locationY: y, pageX: x, pageY: y } };
}

async function renderPointer() {
  await render(
    <ChartPointer
      count={5}
      width={200}
      height={100}
      color="red"
      yAt={() => 50}
      labelWidth={80}
      labelHeight={20}
      renderLabel={(index) => <Text>{`점 ${index}`}</Text>}
    />,
  );
  return screen.getByTestId('chart-pointer');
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

  test('옆으로 끌기 시작하면 기다리지 않고 바로 가까운 점의 값을 보여 주고 따라간다', async () => {
    const area = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(10));
    expect(screen.queryByText(/^점/)).toBeNull();
    await fireEvent(area, 'responderMove', touch(55));
    expect(screen.getByText('점 1')).toBeOnTheScreen();
    await fireEvent(area, 'responderMove', touch(190));
    expect(screen.getByText('점 4')).toBeOnTheScreen();
  });

  test('위아래로 끌면 화면 스크롤이니 값을 보여 주지 않고 스크롤에 넘겨준다', async () => {
    const area = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(100, 50));
    await fireEvent(area, 'responderMove', touch(103, 80));
    expect(screen.queryByText(/^점/)).toBeNull();
    expect(area.props.onResponderTerminationRequest()).toBe(true);
  });

  test('누른 채 잠깐 기다리면 그 자리 값을 보여 주고, 그 뒤로는 화면 스크롤에 넘기지 않는다', async () => {
    jest.useFakeTimers();
    const area = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(100));
    await act(() => jest.advanceTimersByTime(150));
    expect(screen.getByText('점 2')).toBeOnTheScreen();
    expect(area.props.onResponderTerminationRequest()).toBe(false);
  });

  test('손을 떼면 값이 사라진다', async () => {
    const area = await renderPointer();

    await fireEvent(area, 'responderGrant', touch(10));
    await fireEvent(area, 'responderMove', touch(60));
    await fireEvent(area, 'responderRelease', touch(60));
    expect(screen.queryByText(/^점/)).toBeNull();
  });
});
