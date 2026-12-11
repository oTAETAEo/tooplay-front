import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

/** 움직이지 않고 이만큼 누르고 있으면 그 자리 값을 보여 준다(ms) */
const HOLD_MS = 150;
/** 옆으로 이만큼 움직이면 기다리지 않고 바로 값을 보여 준다(pt) */
const DRAG_START = 6;
/** 표시 점 지름(pt) */
const DOT_SIZE = 8;
/** 점과 말풍선 사이(pt) */
const LABEL_GAP = 8;

/** 손가락 가로 위치(x)에서 가장 가까운 점 번호. 점은 폭 안에 같은 간격으로 양 끝까지 놓인다 */
export function pointerIndexAt(x: number, count: number, width: number): number {
  if (count <= 1) return 0;
  const index = Math.round(x / (width / (count - 1)));
  return Math.min(Math.max(index, 0), count - 1);
}

type ChartPointerProps = {
  /** 점 개수 */
  count: number;
  /** 점이 놓이는 폭(pt). 첫 점은 왼쪽 끝, 마지막 점은 오른쪽 끝이다 */
  width: number;
  /** 손가락을 받는 높이(pt) */
  height: number;
  /** 세로선이 시작하는 높이(pt). 그래프 그림 맨 위 */
  plotTop?: number;
  color: string;
  /** index번째 점의 세로 위치(이 층 위에서부터 pt) */
  yAt: (index: number) => number;
  labelWidth: number;
  labelHeight: number;
  renderLabel: (index: number) => ReactNode;
};

/**
 * 그래프 위에 겹쳐 손가락 자리의 값을 보여 주는 층. 옆으로 끌거나 잠깐 누르고 있으면 세로선, 점, 말풍선이 나온다.
 * 손가락이 움직일 때 이 층만 다시 그리고 그래프는 그대로 두어서 끌어도 늦지 않는다.
 * 위아래로 끌면 값을 보여 주지 않고 화면 스크롤에 넘긴다.
 */
export function ChartPointer({
  count,
  width,
  height,
  plotTop = 0,
  color,
  yAt,
  labelWidth,
  labelHeight,
  renderLabel,
}: ChartPointerProps) {
  const [index, setIndex] = useState<number | null>(null);
  const active = useRef(false);
  const start = useRef({ pageX: 0, pageY: 0, locationX: 0 });
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  useEffect(() => clearHold, []);

  const show = (x: number) => {
    active.current = true;
    setIndex(pointerIndexAt(x, count, width));
  };
  const hide = () => {
    clearHold();
    active.current = false;
    setIndex(null);
  };

  const handleGrant = (event: GestureResponderEvent) => {
    const { pageX, pageY, locationX } = event.nativeEvent;
    start.current = { pageX, pageY, locationX };
    clearHold();
    holdTimer.current = setTimeout(() => show(start.current.locationX), HOLD_MS);
  };

  const handleMove = (event: GestureResponderEvent) => {
    const { pageX, pageY, locationX } = event.nativeEvent;
    if (active.current) {
      setIndex(pointerIndexAt(locationX, count, width));
      return;
    }
    const dx = Math.abs(pageX - start.current.pageX);
    const dy = Math.abs(pageY - start.current.pageY);
    if (dx >= DRAG_START && dx > dy) {
      clearHold();
      show(locationX);
    } else if (dy >= DRAG_START) {
      // 위아래로 끄는 중이다. 화면이 스크롤되니 기다리던 값 보기를 그만둔다
      clearHold();
    }
  };

  const x = index === null ? 0 : (width / Math.max(count - 1, 1)) * index;
  const y = index === null ? 0 : yAt(index);
  const labelLeft = Math.min(Math.max(x - labelWidth / 2, 0), width - labelWidth);
  // 말풍선은 점 위에 두고, 위에 자리가 없으면 점 아래에 둔다
  const above = y - DOT_SIZE / 2 - LABEL_GAP - labelHeight;
  const labelTop = above >= 0 ? above : y + DOT_SIZE / 2 + LABEL_GAP;

  return (
    <View
      testID="chart-pointer"
      style={[styles.layer, { width, height }]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // 값을 보여 주는 중에는 화면 스크롤이 손가락을 가져가지 못하게 한다
      onResponderTerminationRequest={() => !active.current}
      onResponderGrant={handleGrant}
      onResponderMove={handleMove}
      onResponderRelease={hide}
      onResponderTerminate={hide}
    >
      {index !== null && (
        // 손가락 위치(locationX)가 늘 이 층 기준이 되도록 안의 그림은 터치를 받지 않는다
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View
            style={[
              styles.strip,
              { left: x, top: plotTop, height: height - plotTop, backgroundColor: color },
            ]}
          />
          <View
            style={[
              styles.dot,
              { left: x - DOT_SIZE / 2, top: y - DOT_SIZE / 2, backgroundColor: color },
            ]}
          />
          <View style={[styles.label, { left: labelLeft, top: labelTop, width: labelWidth }]}>
            {renderLabel(index)}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
  strip: { position: 'absolute', width: 1 },
  dot: { position: 'absolute', width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
  label: { position: 'absolute' },
});
