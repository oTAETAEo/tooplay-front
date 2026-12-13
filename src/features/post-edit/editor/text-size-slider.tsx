import { useState } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Polygon } from 'react-native-svg';

import { useTheme } from '@/shared/theme';

import { TEXT_SIZE_MAX, TEXT_SIZE_MIN, clampTextSize } from './edit-state';

/**
 * 녹화 402pt 너비 기준: 화면 왼쪽 가장자리의 세로 막대(위가 넓은 쐐기), 손잡이 지름 약 20.
 * 손잡이는 반쯤 화면 밖에 걸친다. 끌기 쉽게 터치 영역은 넓힌다
 */
export const TEXT_SIZE_SLIDER_HEIGHT = 200;
const TOUCH_WIDTH = 44;
const KNOB = 20;
const WEDGE_TOP = 6;
const WEDGE_BOTTOM = 2;
const STEP = (TEXT_SIZE_MAX - TEXT_SIZE_MIN) / 20;

type TextSizeSliderProps = {
  label: string;
  size: number;
  onChange: (size: number) => void;
};

/** 텍스트 도구 왼쪽 글자 크기 막대: 위로 올리면 커지고 내리면 작아진다 */
export function TextSizeSlider({ label, size, onChange }: TextSizeSliderProps) {
  const { colors, radius } = useTheme();
  const [height, setHeight] = useState(TEXT_SIZE_SLIDER_HEIGHT);
  const ratio = (size - TEXT_SIZE_MIN) / (TEXT_SIZE_MAX - TEXT_SIZE_MIN);
  const toSize = (y: number) =>
    clampTextSize(TEXT_SIZE_MAX - (y / Math.max(1, height)) * (TEXT_SIZE_MAX - TEXT_SIZE_MIN));

  const drag = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((event) => onChange(toSize(event.y)))
    .onUpdate((event) => onChange(toSize(event.y)));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') onChange(clampTextSize(size + STEP));
    if (event.nativeEvent.actionName === 'decrement') onChange(clampTextSize(size - STEP));
  };

  return (
    <GestureDetector gesture={drag}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{
          min: Math.round(TEXT_SIZE_MIN * 100),
          max: Math.round(TEXT_SIZE_MAX * 100),
          now: Math.round(size * 100),
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={onAccessibilityAction}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        style={styles.touch}
      >
        <Svg width={WEDGE_TOP} height={height} style={styles.wedge}>
          <Polygon
            points={`0,0 ${WEDGE_TOP},0 ${(WEDGE_TOP + WEDGE_BOTTOM) / 2},${height} ${(WEDGE_TOP - WEDGE_BOTTOM) / 2},${height}`}
            fill={colors.mediaText}
            opacity={0.7}
          />
        </Svg>
        <View
          style={[
            styles.knob,
            {
              top: (1 - ratio) * height - KNOB / 2,
              borderRadius: radius.full,
              backgroundColor: colors.mediaText,
            },
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  touch: { width: TOUCH_WIDTH, height: TEXT_SIZE_SLIDER_HEIGHT },
  wedge: { position: 'absolute', left: 2 },
  knob: { position: 'absolute', left: 5 - KNOB / 2, width: KNOB, height: KNOB },
});
