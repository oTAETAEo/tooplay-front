import { useState } from 'react';
import { Animated } from 'react-native';

/**
 * 인스타그램처럼 아래로 스크롤하면 헤더가 위로 밀려 숨고, 조금이라도 위로 올리면 그 자리에서 다시 내려온다.
 * 맨 위까지 돌아가지 않아도 된다.
 *
 * 스크롤 위치를 diffClamp로 0~height 사이에 가둔다. 아래로 간 만큼 늘고 위로 간 만큼 줄어드는 값이라,
 * 방향을 바꾸는 즉시 헤더가 움직인다. 계산은 네이티브 드라이버가 해서 스크롤 중 JS를 거치지 않는다.
 */
export function useCollapsingHeader(height: number) {
  const [animation] = useState(() => {
    const scrollY = new Animated.Value(0);
    // 맨 위에서 당길 때(새로고침) 음수 위치는 0으로 본다. 그러지 않으면 놓는 순간 헤더가 숨는다.
    const clampedY = scrollY.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
      extrapolateLeft: 'clamp',
    });
    const translateY = Animated.diffClamp(clampedY, 0, height).interpolate({
      inputRange: [0, height],
      outputRange: [0, -height],
    });
    const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
      useNativeDriver: true,
    });
    return { translateY, onScroll };
  });
  return animation;
}
