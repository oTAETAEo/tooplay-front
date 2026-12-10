import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Animated, Image, StyleSheet, useWindowDimensions } from 'react-native';

/**
 * 앱 코드로 그리는 스플래시 화면.
 * 네이티브 스플래시는 배경색만 보여주고(app.json), 그 위에 이 화면이 로고와 일러스트를 그린다.
 * 위치 값은 Figma 시안(360×800 프레임, docs/design/splash-mockup.png)에서 측정한 값이다.
 */

const BACKGROUND = '#FFF8F4';

const LOGO = require('@/assets/images/splash/splash-logo.png');
const LOGO_SIZE = { width: 329, height: 224 };
/** 로고 이미지 안에서 실제 그림(아이콘~문구)의 세로 중심. 그림은 y 34~223에 있다. */
const LOGO_CONTENT_CENTER_Y = 34 + 190 / 2;
/** 시안에서 로고 그림의 세로 중심 위치: 800 중 340.5 */
const LOGO_CENTER_RATIO = 340.5 / 800;

const ILLUSTRATION = require('@/assets/images/splash/splash-illustration.png');
/** 일러스트는 화면 가로를 꽉 채우고 바닥에 붙는다. 원본 360×413. */
const ILLUSTRATION_ASPECT = 413 / 360;

const FADE_IN_MS = 250;
const HOLD_MS = 1200;
const FADE_OUT_MS = 300;

type AppSplashProps = {
  onFinish: () => void;
};

export function AppSplash({ onFinish }: AppSplashProps) {
  const { width, height } = useWindowDimensions();
  const [contentOpacity] = useState(() => new Animated.Value(0));
  const [overlayOpacity] = useState(() => new Animated.Value(1));
  const [started, setStarted] = useState(false);

  const handleLayout = () => {
    if (started) return;
    setStarted(true);

    // 이 화면이 그려질 준비가 되면 네이티브 스플래시를 내리고 바로 이어서 보여준다.
    SplashScreen.hide();
    Animated.sequence([
      Animated.timing(contentOpacity, { toValue: 1, duration: FADE_IN_MS, useNativeDriver: true }),
      Animated.delay(HOLD_MS),
      Animated.timing(overlayOpacity, { toValue: 0, duration: FADE_OUT_MS, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (finished) onFinish();
    });
  };

  const logoTop = height * LOGO_CENTER_RATIO - LOGO_CONTENT_CENTER_Y;

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.container, { opacity: overlayOpacity }]}
      onLayout={handleLayout}
    >
      <StatusBar style="dark" />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: contentOpacity }]}>
        <Image
          source={LOGO}
          style={[styles.logo, { top: logoTop, left: (width - LOGO_SIZE.width) / 2 }]}
          accessibilityLabel="TOOPLAY, 운동이 이야기가 되는 공간"
        />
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
    backgroundColor: BACKGROUND,
    zIndex: 1,
  },
  logo: {
    position: 'absolute',
    width: LOGO_SIZE.width,
    height: LOGO_SIZE.height,
  },
  illustration: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
});
