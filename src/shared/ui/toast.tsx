import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/shared/theme';

import { AppText } from './app-text';

export const TOAST_DURATION_MS = 2500;
const FADE_IN_MS = 150;

type ToastApi = { show: (message: string) => void };

const ToastContext = createContext<ToastApi | null>(null);

/**
 * 화면을 바꾸지 않는 짧은 알림(좋아요 실패 등). 앱 최상단(app/_layout)에 한 번 둔다.
 * 한 번에 하나만 보이고, 새로 띄우면 이전 것을 바꾼다. 터치는 아래 화면으로 그대로 지나간다.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);

  const show = useCallback((message: string) => {
    setToast((previous) => ({ id: (previous?.id ?? 0) + 1, message }));
    // iOS VoiceOver는 화면에 나타난 알림을 스스로 읽지 않아서 직접 읽어 준다.
    AccessibilityInfo.announceForAccessibility(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext value={api}>
      {children}
      {toast && <ToastMessage key={toast.id} message={toast.message} />}
    </ToastContext>
  );
}

/** const toast = useToast(); toast.show(t('post.likeFailed')) */
export function useToast() {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast는 ToastProvider 안에서만 쓸 수 있다(app/_layout).');
  return api;
}

function ToastMessage({ message }: { message: string }) {
  const { colors, layout, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: FADE_IN_MS, useNativeDriver: true }).start();
  }, [opacity]);

  return (
    <Animated.View
      pointerEvents="none"
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          opacity,
          bottom: insets.bottom + spacing.lg,
          left: layout.screenMargin,
          right: layout.screenMargin,
          backgroundColor: colors.surfaceInverse,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md - spacing.xs,
        },
      ]}
    >
      <AppText variant="s" style={{ color: colors.textInverse, textAlign: 'center' }}>
        {message}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: { position: 'absolute' },
});
