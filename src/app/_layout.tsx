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
import { fontAssets, radius, useTheme } from '@/shared/theme';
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
  const { colors } = useTheme();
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
          // 로그인 상태가 바뀌면 막힌 화면이 스스로 첫 번째로 열 수 있는 화면으로 바뀐다(SDK 58).
          // 로그인하면 홈((tabs)의 index), 로그아웃하면 login. 중간에 Redirect 화면을 두면 이동이 두 번 보인다.
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={signedIn}>
              {/* 탭 화면들. 첫 탭(홈)이 앱의 첫 경로("/")라 로그인 상태면 앱을 열 때 바로 나온다 */}
              <Stack.Screen name="(tabs)" />
              {/* 피드의 댓글 버튼으로 여는 댓글 시트. 처음엔 70%, 끝까지 늘릴 수 있다 */}
              <Stack.Screen
                name="post/[postId]/comments"
                options={{
                  presentation: 'formSheet',
                  // iOS 26은 끝까지 올라오지 않은 시트를 화면 가장자리에서 띄워 그려 양옆과 아래가 빈다(Pro Max에서 확인).
                  // 처음부터 화면을 꽉 채우도록 끝까지 올린 높이 하나만 둔다. 끌어 내리면 닫힌다.
                  sheetAllowedDetents: [1],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: radius.lg,
                }}
              />
            </Stack.Protected>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="login" />
              {/* 신규 회원은 로그인 뒤 약관에 동의해야 가입이 끝난다(아직 로그인 전 상태) */}
              <Stack.Screen name="terms/index" />
              <Stack.Screen
                name="terms/[type]"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [1],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: radius.lg,
                }}
              />
              {/* 약관 동의 다음 단계. 가입완료를 누르면 로그인 상태가 되어 홈으로 넘어간다 */}
              <Stack.Screen name="profile-setup/index" />
              <Stack.Screen
                name="profile-setup/[option]"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: 'fitToContents',
                  sheetGrabberVisible: true,
                  sheetCornerRadius: radius.lg,
                  // 시트가 내용 아래에 더하는 안전 영역도 흰색으로 칠한다
                  contentStyle: { backgroundColor: colors.surface },
                }}
              />
            </Stack.Protected>
          </Stack>
        )}
      </ToastProvider>
      {!splashDone && <AppSplash ready={ready} onFinish={handleSplashFinish} />}
    </QueryClientProvider>
  );
}
