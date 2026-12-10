import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { TOAST_DURATION_MS, ToastProvider, useToast } from './toast';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

function Trigger({ messages }: { messages: string[] }) {
  const toast = useToast();
  return (
    <Pressable onPress={() => messages.forEach((message) => toast.show(message))}>
      <Text>trigger</Text>
    </Pressable>
  );
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('Toast', () => {
  test('show로 띄운 문구를 스크린 리더에 알림으로 보여 주고, 잠시 뒤 사라진다', async () => {
    await render(
      <ToastProvider>
        <Trigger messages={['좋아요를 누르지 못했어요']} />
      </ToastProvider>,
    );

    await userEvent.setup().press(screen.getByText('trigger'));
    expect(screen.getByRole('alert')).toHaveTextContent('좋아요를 누르지 못했어요');

    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS + 1000));
    expect(screen.queryByText('좋아요를 누르지 못했어요')).toBeNull();
  });

  test('연달아 띄우면 마지막 문구 하나만 보인다', async () => {
    await render(
      <ToastProvider>
        <Trigger messages={['첫 번째', '두 번째']} />
      </ToastProvider>,
    );

    await userEvent.setup().press(screen.getByText('trigger'));

    expect(screen.queryByText('첫 번째')).toBeNull();
    expect(screen.getByText('두 번째')).toBeOnTheScreen();
  });

  test('ToastProvider 밖에서 useToast를 쓰면 바로 알 수 있게 에러를 낸다', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(render(<Trigger messages={[]} />)).rejects.toThrow('ToastProvider');
  });
});
