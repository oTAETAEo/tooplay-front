import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import * as ReactNative from 'react-native';

import { ColorSchemeOverride } from './color-scheme-override';
import { colors } from './tokens';
import { useTheme } from './use-theme';

const mockColorScheme = (scheme: 'light' | 'dark') =>
  jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useTheme', () => {
  test('기기 설정이 다크면 다크 색을 준다', async () => {
    mockColorScheme('dark');

    const { result } = await renderHook(() => useTheme());

    expect(result.current.scheme).toBe('dark');
    expect(result.current.colors).toBe(colors.dark);
  });

  test('ColorSchemeOverride 안에서는 기기 설정과 상관없이 정한 모드의 색을 준다', async () => {
    mockColorScheme('dark');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ColorSchemeOverride scheme="light">{children}</ColorSchemeOverride>
    );

    const { result } = await renderHook(() => useTheme(), { wrapper });

    expect(result.current.scheme).toBe('light');
    expect(result.current.colors).toBe(colors.light);
  });
});
