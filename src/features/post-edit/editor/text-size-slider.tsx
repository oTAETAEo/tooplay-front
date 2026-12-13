import { useEffect, useState } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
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
/** 다 보일 때 막대를 오른쪽으로 내미는 거리. 손잡이가 화면 안에 다 들어오고 가장자리와 조금 띄운다 */
export const TEXT_SIZE_SLIDER_SHIFT = 16;
/** 처음 열고 나서, 손을 떼고 나서 왼쪽에 붙기까지 */
export const TEXT_SIZE_SLIDER_OPEN_MS = 3000;
export const TEXT_SIZE_SLIDER_RELEASE_MS = 1500;
const SLIDE_MS = 200;

type TextSizeSliderProps = {
  label: string;
  size: number;
  onChange: (size: number) => void;
  /** 바뀌면(글자를 치면) 막대를 왼쪽에 붙인다 */
  collapseKey?: unknown;
};

/**
 * 텍스트 도구 왼쪽 글자 크기 막대: 위로 올리면 커지고 내리면 작아진다.
 * 처음 열면 다 보이다가, 글자를 치거나 잠시 지나면 왼쪽 가장자리에 붙는다. 만지면 다시 다 보인다
 */
export function TextSizeSlider({ label, size, onChange, collapseKey }: TextSizeSliderProps) {
  const { colors, radius } = useTheme();
  const [height, setHeight] = useState(TEXT_SIZE_SLIDER_HEIGHT);
  const [expanded, setExpanded] = useState(true);
  const [touching, setTouching] = useState(false);
  // 처음 열 때와 손을 뗄 때 잠시 뒤 붙이는 타이머. 만지는 동안은 붙이지 않는다
  const [collapseAfter, setCollapseAfter] = useState<number | null>(TEXT_SIZE_SLIDER_OPEN_MS);
  const [lastKey, setLastKey] = useState(collapseKey);
  if (collapseKey !== lastKey) {
    setLastKey(collapseKey);
    if (!touching) {
      setExpanded(false);
      setCollapseAfter(null);
    }
  }
  useEffect(() => {
    if (collapseAfter === null) return;
    const id = setTimeout(() => {
      setExpanded(false);
      setCollapseAfter(null);
    }, collapseAfter);
    return () => clearTimeout(id);
  }, [collapseAfter]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: withTiming(expanded ? TEXT_SIZE_SLIDER_SHIFT : 0, { duration: SLIDE_MS }) },
    ],
  }));
  const ratio = (size - TEXT_SIZE_MIN) / (TEXT_SIZE_MAX - TEXT_SIZE_MIN);
  const toSize = (y: number) =>
    clampTextSize(TEXT_SIZE_MAX - (y / Math.max(1, height)) * (TEXT_SIZE_MAX - TEXT_SIZE_MIN));

  const drag = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((event) => {
      setTouching(true);
      setExpanded(true);
      setCollapseAfter(null);
      onChange(toSize(event.y));
    })
    .onUpdate((event) => onChange(toSize(event.y)))
    .onFinalize(() => {
      setTouching(false);
      setCollapseAfter(TEXT_SIZE_SLIDER_RELEASE_MS);
    });

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') onChange(clampTextSize(size + STEP));
    if (event.nativeEvent.actionName === 'decrement') onChange(clampTextSize(size - STEP));
  };

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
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
        style={[styles.touch, slideStyle]}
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
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  touch: { width: TOUCH_WIDTH, height: TEXT_SIZE_SLIDER_HEIGHT },
  wedge: { position: 'absolute', left: 2 },
  knob: { position: 'absolute', left: 5 - KNOB / 2, width: KNOB, height: KNOB },
});
