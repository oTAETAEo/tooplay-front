import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { AppSplash } from '@/features/splash/app-splash';

// 네이티브 스플래시가 저절로 사라지지 않게 잡아 둔다. AppSplash가 준비되면 직접 내린다.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [splashDone, setSplashDone] = useState(false);

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
      {!splashDone && <AppSplash onFinish={() => setSplashDone(true)} />}
    </>
  );
}
