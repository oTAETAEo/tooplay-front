import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/** 녹화 402pt 너비 기준: 막대 굵기 약 4, 손잡이 지름 약 20(안에 고른 색 점), 막대 한 칸 약 65 */
const TRACK_HEIGHT = 4;
const KNOB = 20;
const KNOB_DOT = 12;
const TOUCH_HEIGHT = 36;
/** 접근성 증가·감소 한 번(전체의 5%) */
const STEP = 0.05;

type ColorSliderProps = {
  label: string;
  /** 0~1 */
  value: number;
  /** 막대 그라데이션(왼쪽부터) */
  stops: string[];
  /** 손잡이 가운데 점(지금 고른 색) */
  knobColor: string;
  onChange: (value: number) => void;
};

/** 텍스트 도구 색 판의 색조·채도·밝기 막대: 위에 작은 이름, 그라데이션 막대, 흰 손잡이 */
export function ColorSlider({ label, value, stops, knobColor, onChange }: ColorSliderProps) {
  const { colors, radius } = useTheme();
  const [width, setWidth] = useState(0);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const toValue = (x: number) => clamp(x / Math.max(1, width));

  const drag = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((event) => onChange(toValue(event.x)))
    .onUpdate((event) => onChange(toValue(event.x)));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') onChange(clamp(value + STEP));
    if (event.nativeEvent.actionName === 'decrement') onChange(clamp(value - STEP));
  };

  return (
    <View>
      <AppText variant="xxs" style={[styles.label, { color: colors.mediaTextSecondary }]}>
        {label}
      </AppText>
      <GestureDetector gesture={drag}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAccessibilityAction}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={styles.touch}
        >
          <LinearGradient
            colors={stops as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.track, { borderRadius: radius.full }]}
          />
          <View
            style={[
              styles.knob,
              {
                left: value * width - KNOB / 2,
                borderRadius: radius.full,
                backgroundColor: colors.mediaText,
              },
            ]}
          >
            <View style={[styles.dot, { borderRadius: radius.full, backgroundColor: knobColor }]} />
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fontFamily.regular },
  touch: { height: TOUCH_HEIGHT, justifyContent: 'center' },
  track: { height: TRACK_HEIGHT },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: KNOB_DOT, height: KNOB_DOT },
});
