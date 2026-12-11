import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';

import { useSessionStore } from '@/features/auth/session-store';
import { connectAuthToApiClient, restoreSession } from '@/features/auth/token-store';
import { AppSplash } from '@/features/splash/app-splash';
import { queryClient } from '@/shared/api/query-client';
import { setupI18n } from '@/shared/i18n';
import { fontAssets, radius } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';

// 네이티브 스플래시가 저절로 사라지지 않게 잡아 둔다. AppSplash가 준비되면 직접 내린다.
SplashScreen.preventAutoHideAsync();
// API 클라이언트가 로그인 토큰을 쓰게 연결한다(ADR-0002).
connectAuthToApiClient();
// 기기 언어로 문구와 Accept-Language를 정한다(ADR-0005).
setupI18n();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const status = useSessionStore((state) => state.status);
  const [splashDone, setSplashDone] = useState(false);
  const handleSplashFinish = useCallback(() => setSplashDone(true), []);

  // 스플래시 동안 키체인의 리프레시 토큰으로 로그인 상태를 복구한다.
  useEffect(() => {
    restoreSession();
  }, []);

  // 폰트를 못 불러와도 앱은 띄운다(기본 폰트로 표시됨).
  const ready = (fontsLoaded || fontError != null) && status !== 'restoring';
  const signedIn = status === 'signedIn';

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="auto" />
      <ToastProvider>
        {ready && (
          // 로그인 상태가 바뀌면 막힌 화면에서 자동으로 빠져나간다(로그아웃 → index → 로그인).
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="login" />
              {/* 신규 회원은 로그인 뒤 약관에 동의해야 가입이 끝난다(아직 로그인 전 상태) */}
              <Stack.Screen name="terms/index" />
              <Stack.Screen
                name="terms/[type]"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.6, 1],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: radius.lg,
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="home" />
            </Stack.Protected>
          </Stack>
        )}
      </ToastProvider>
      {!splashDone && <AppSplash ready={ready} onFinish={handleSplashFinish} />}
    </QueryClientProvider>
  );
}
