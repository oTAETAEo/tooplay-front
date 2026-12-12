import { useState } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { layout, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/** 접근성 증가·감소 한 번의 크기 */
const STEP = 10;
const TRACK_HEIGHT = 2;
const THUMB = 20;
const TOUCH_HEIGHT = 44;

type ValueSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

/** 수정 시트의 가로 슬라이더: 지금 값 숫자, 가운데(0) 눈금, 끌어서 바꾸기 */
export function ValueSlider({ label, value, min, max, onChange }: ValueSliderProps) {
  const { colors, radius } = useTheme();
  const [width, setWidth] = useState(0);
  const clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)));
  const toValue = (x: number) => clamp(min + (x / Math.max(1, width)) * (max - min));
  const ratio = (value - min) / (max - min);
  const zero = (0 - min) / (max - min);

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
    <View style={styles.wrap}>
      <AppText variant="m" style={[styles.value, { color: colors.mediaText }]}>
        {String(value)}
      </AppText>
      <GestureDetector gesture={drag}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ min, max, now: value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAccessibilityAction}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={styles.touch}
        >
          <View style={[styles.track, { backgroundColor: colors.mediaBorder }]} />
          <View
            style={[
              styles.tick,
              { left: zero * width - 1, backgroundColor: colors.mediaTextSecondary },
            ]}
          />
          <View
            style={[
              styles.thumb,
              {
                left: ratio * width - THUMB / 2,
                borderRadius: radius.full,
                backgroundColor: colors.mediaText,
              },
            ]}
          />
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: layout.screenMargin + 8, gap: 8 },
  value: { textAlign: 'center' },
  touch: { height: TOUCH_HEIGHT, justifyContent: 'center' },
  track: { height: TRACK_HEIGHT },
  tick: { position: 'absolute', width: 2, height: 12 },
  thumb: { position: 'absolute', width: THUMB, height: THUMB },
});
