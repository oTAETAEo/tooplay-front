import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, useWindowDimensions } from 'react-native';

import { useTheme } from '@/shared/theme';
import { BrandLogo } from '@/shared/ui';

/**
 * 앱 코드로 그리는 스플래시 화면.
 * 네이티브 스플래시는 배경색만 보여주고(app.json), 그 위에 이 화면이 로고와 일러스트를 그린다.
 * 위치 값은 Figma 시안(360×800 프레임, docs/design/splash-mockup.png)에서 측정한 값이다.
 *
 * 순서: 나타남(FADE_IN) → 최소 HOLD 동안 유지 → 앱 준비(ready)까지 기다림 → 사라짐(FADE_OUT)
 * 사라질 때 아래에 깔린 첫 화면이 서서히 드러난다. 로고는 같은 위치라 그대로 보인다.
 */

const ILLUSTRATION = require('@/assets/images/splash/splash-illustration.png');
/** 일러스트는 화면 가로를 꽉 채우고 바닥에 붙는다. 원본 360×413. */
const ILLUSTRATION_ASPECT = 413 / 360;

const FADE_IN_MS = 250;
const HOLD_MS = 1200;
const FADE_OUT_MS = 600;

type AppSplashProps = {
  /** 폰트 등 첫 화면에 필요한 것이 준비됐는지 */
  ready: boolean;
  onFinish: () => void;
};

export function AppSplash({ ready, onFinish }: AppSplashProps) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const [contentOpacity] = useState(() => new Animated.Value(0));
  const [overlayOpacity] = useState(() => new Animated.Value(1));
  const [started, setStarted] = useState(false);
  const [holdDone, setHoldDone] = useState(false);

  const handleLayout = () => {
    if (started) return;
    setStarted(true);

    // 이 화면이 그려질 준비가 되면 네이티브 스플래시를 내리고 바로 이어서 보여준다.
    SplashScreen.hide();
    Animated.sequence([
      Animated.timing(contentOpacity, { toValue: 1, duration: FADE_IN_MS, useNativeDriver: true }),
      Animated.delay(HOLD_MS),
    ]).start(({ finished }) => {
      if (finished) setHoldDone(true);
    });
  };

  useEffect(() => {
    if (!holdDone || !ready) return;

    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: FADE_OUT_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onFinish();
    });
  }, [holdDone, ready, overlayOpacity, onFinish]);

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        { backgroundColor: colors.brandBackground, opacity: overlayOpacity },
      ]}
      onLayout={handleLayout}
    >
      <StatusBar style="dark" />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: contentOpacity }]}>
        <BrandLogo />
        <Image
          source={ILLUSTRATION}
          style={[styles.illustration, { width, height: width * ILLUSTRATION_ASPECT }]}
          accessible={false}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 1,
  },
  illustration: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
});
