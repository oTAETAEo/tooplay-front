import { act, renderHook } from '@testing-library/react-native';

import { notifyPostRemoved } from '@/shared/api/post-removal';

import { useLeaveWhenPostRemoved } from './use-leave-when-post-removed';

let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

beforeEach(() => {
  mockFocused = true;
});

describe('useLeaveWhenPostRemoved', () => {
  test('보고 있는 글이 빠지면 한 번만 leave를 부른다', async () => {
    const leave = jest.fn();
    await renderHook(() => useLeaveWhenPostRemoved(5, leave));

    await act(() => notifyPostRemoved(5));
    await act(() => notifyPostRemoved(5));

    expect(leave).toHaveBeenCalledTimes(1);
  });

  test('다른 글이 빠지면 부르지 않는다', async () => {
    const leave = jest.fn();
    await renderHook(() => useLeaveWhenPostRemoved(5, leave));

    await act(() => notifyPostRemoved(6));

    expect(leave).not.toHaveBeenCalled();
  });

  test('시트가 위에 있어 화면이 가려져 있으면 다시 보일 때 부른다', async () => {
    mockFocused = false;
    const leave = jest.fn();
    const { rerender } = await renderHook(() => useLeaveWhenPostRemoved(5, leave));

    await act(() => notifyPostRemoved(5));
    expect(leave).not.toHaveBeenCalled();

    mockFocused = true;
    await rerender({});
    expect(leave).toHaveBeenCalledTimes(1);
  });
});
