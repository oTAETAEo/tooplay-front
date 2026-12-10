import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';

import { AppSplash } from '@/features/splash/app-splash';
import { fontAssets } from '@/shared/theme';

// 네이티브 스플래시가 저절로 사라지지 않게 잡아 둔다. AppSplash가 준비되면 직접 내린다.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  // 폰트를 못 불러와도 앱은 띄운다(기본 폰트로 표시됨).
  const ready = fontsLoaded || fontError != null;
  const [splashDone, setSplashDone] = useState(false);
  const handleSplashFinish = useCallback(() => setSplashDone(true), []);

  return (
    <>
      <StatusBar style="auto" />
      {ready && <Stack screenOptions={{ headerShown: false }} />}
      {!splashDone && <AppSplash ready={ready} onFinish={handleSplashFinish} />}
    </>
  );
}
