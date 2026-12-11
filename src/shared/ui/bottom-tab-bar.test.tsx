import { render, screen, userEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BottomTabBar, type BottomTabItem } from './bottom-tab-bar';

const ITEMS: BottomTabItem[] = [
  { key: 'index', icon: 'home', label: '홈' },
  { key: 'search', icon: 'search', label: '검색' },
  { key: 'shok', icon: 'motionPlay', label: '쇽' },
  { key: 'profile', icon: 'personFill', label: '프로필' },
  { key: 'records', icon: 'records', label: '나의 기록' },
];

describe('BottomTabBar', () => {
  test('탭마다 스크린 리더가 읽을 이름이 있는 탭 버튼을 그린다', async () => {
    await render(<BottomTabBar items={ITEMS} activeKey="index" onPress={jest.fn()} />);

    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('tab', { name: '나의 기록' })).toBeOnTheScreen();
  });

  test('지금 탭만 선택 상태다', async () => {
    await render(<BottomTabBar items={ITEMS} activeKey="index" onPress={jest.fn()} />);

    expect(screen.getByRole('tab', { name: '홈' })).toBeSelected();
    expect(screen.getByRole('tab', { name: '검색' })).not.toBeSelected();
  });

  test('탭을 누르면 그 탭의 key를 알린다', async () => {
    const onPress = jest.fn();
    await render(<BottomTabBar items={ITEMS} activeKey="index" onPress={onPress} />);

    await userEvent.press(screen.getByRole('tab', { name: '검색' }));

    expect(onPress).toHaveBeenCalledWith('search');
  });

  test('화면 아래에 붙어 있고, 홈 인디케이터 자리만큼 아래를 비운다', async () => {
    // 홈 인디케이터가 있는 아이폰처럼 아래 안전 영역을 34로 준다
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets: { top: 62, left: 0, right: 0, bottom: 34 },
        }}
      >
        <BottomTabBar items={ITEMS} activeKey="index" onPress={jest.fn()} />
      </SafeAreaProvider>,
    );

    const bar = screen.getByTestId('bottom-tab-bar');
    expect(bar).not.toHaveStyle({ position: 'absolute' });
    expect(bar).toHaveStyle({ paddingBottom: 34 });
  });
});
