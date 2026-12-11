import { act, renderHook } from '@testing-library/react-native';
import { Dimensions, Keyboard, type KeyboardEvent } from 'react-native';

import { useKeyboardInset } from './use-keyboard-inset';

type Listener = (event: KeyboardEvent) => void;

describe('useKeyboardInset', () => {
  let listeners: Record<string, Listener>;
  const remove = jest.fn();

  beforeEach(() => {
    listeners = {};
    remove.mockClear();
    jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
      listeners[name] = listener as Listener;
      return { remove } as unknown as ReturnType<typeof Keyboard.addListener>;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  const keyboardAt = (top: number) =>
    ({ endCoordinates: { screenY: top, height: 0, screenX: 0, width: 0 } }) as KeyboardEvent;

  it('키보드가 없으면 0이다', async () => {
    const { result } = await renderHook(() => useKeyboardInset());
    expect(result.current).toBe(0);
  });

  it('키보드가 올라오면 화면 아래에서 키보드 윗변까지의 높이를 돌려준다', async () => {
    const windowHeight = Dimensions.get('window').height;
    const { result } = await renderHook(() => useKeyboardInset());

    await act(async () => listeners.keyboardWillShow(keyboardAt(windowHeight - 336)));
    expect(result.current).toBe(336);

    await act(async () => listeners.keyboardWillHide(keyboardAt(windowHeight)));
    expect(result.current).toBe(0);
  });

  it('화면을 떠나면 듣기를 멈춘다', async () => {
    const { unmount } = await renderHook(() => useKeyboardInset());
    await unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });
});
