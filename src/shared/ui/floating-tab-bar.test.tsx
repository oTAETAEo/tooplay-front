import { render, screen, userEvent } from '@testing-library/react-native';

import { FloatingTabBar, type FloatingTabItem } from './floating-tab-bar';

const ITEMS: FloatingTabItem[] = [
  { key: 'index', icon: 'home', label: '홈' },
  { key: 'search', icon: 'search', label: '검색' },
  { key: 'shok', icon: 'motionPlay', label: '쇽' },
  { key: 'profile', icon: 'personFill', label: '프로필' },
  { key: 'records', icon: 'records', label: '나의 기록' },
];

describe('FloatingTabBar', () => {
  test('탭마다 스크린 리더가 읽을 이름이 있는 탭 버튼을 그린다', async () => {
    await render(<FloatingTabBar items={ITEMS} activeKey="index" onPress={jest.fn()} />);

    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('tab', { name: '나의 기록' })).toBeOnTheScreen();
  });

  test('지금 탭만 선택 상태다', async () => {
    await render(<FloatingTabBar items={ITEMS} activeKey="index" onPress={jest.fn()} />);

    expect(screen.getByRole('tab', { name: '홈' })).toBeSelected();
    expect(screen.getByRole('tab', { name: '검색' })).not.toBeSelected();
  });

  test('탭을 누르면 그 탭의 key를 알린다', async () => {
    const onPress = jest.fn();
    await render(<FloatingTabBar items={ITEMS} activeKey="index" onPress={onPress} />);

    await userEvent.press(screen.getByRole('tab', { name: '검색' }));

    expect(onPress).toHaveBeenCalledWith('search');
  });
});
