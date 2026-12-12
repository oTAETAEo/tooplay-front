import { render, screen, userEvent } from '@testing-library/react-native';

import { setupI18n } from '@/shared/i18n';
import { colors } from '@/shared/theme/tokens';

import { WorkoutStats } from './workout-stats';

beforeAll(() => setupI18n('ko'));

const stats = { distanceKm: 130.5, elevGainM: 488, caloriesCal: 1802 };

describe('WorkoutStats', () => {
  test('거리 · 획득고도 · 칼로리 · 기기를 보여 주고 항목마다 라벨을 읽는다', async () => {
    await render(<WorkoutStats stats={stats} deviceName="ELEMNT BOLT" onPress={jest.fn()} />);

    expect(screen.getByText('130.5')).toBeOnTheScreen();
    expect(screen.getByText('488')).toBeOnTheScreen();
    expect(screen.getByText('1,802')).toBeOnTheScreen();
    expect(screen.getByText('ELEMNT BOLT')).toBeOnTheScreen();
    expect(screen.getByLabelText('거리 130.5km')).toBeOnTheScreen();
    expect(screen.getByLabelText('획득고도 488m')).toBeOnTheScreen();
    expect(screen.getByLabelText('칼로리 1,802Cal')).toBeOnTheScreen();
  });

  test('값이 있는 것만 보인다', async () => {
    await render(
      <WorkoutStats
        stats={{ distanceKm: 42.5, elevGainM: null, caloriesCal: null }}
        deviceName={null}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('42.5')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/획득고도/)).toBeNull();
    expect(screen.queryByLabelText(/칼로리/)).toBeNull();
  });

  test('기록도 기기도 없으면 아무것도 그리지 않는다', async () => {
    await render(<WorkoutStats stats={null} deviceName={null} onPress={jest.fn()} />);

    expect(screen.queryByTestId('workout-stats')).toBeNull();
  });

  test('기록 값이 모두 null이고 기기도 없으면 그리지 않는다(백엔드는 기록이 없어도 stats 객체를 보낸다)', async () => {
    await render(
      <WorkoutStats
        stats={{ distanceKm: null, elevGainM: null, caloriesCal: null }}
        deviceName={null}
        onPress={jest.fn()}
      />,
    );

    expect(screen.queryByTestId('workout-stats')).toBeNull();
  });

  test('누르면 알린다', async () => {
    const onPress = jest.fn();
    await render(<WorkoutStats stats={stats} deviceName={null} onPress={onPress} />);

    await userEvent.press(screen.getByTestId('workout-stats'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('미디어 위(쇽)에서는 값과 기기 이름을 흰 글자로 쓴다', async () => {
    await render(
      <WorkoutStats
        stats={stats}
        deviceName="ELEMNT BOLT"
        appearance="media"
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('130.5')).toHaveStyle({ color: colors.light.mediaText });
    expect(screen.getByText('ELEMNT BOLT')).toHaveStyle({ color: colors.light.mediaText });
  });
});
