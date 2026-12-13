import { useEffect, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

/** 움직이지 않고 이만큼 누르고 있으면 그 자리 값을 보여 준다(ms) */
const HOLD_MS = 150;
/** 옆으로 이만큼 움직이면 기다리지 않고 바로 값을 보여 준다(pt) */
export const DRAG_START = 6;
/** 표시 점 지름(pt) */
const DOT_SIZE = 8;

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
  /** 지금 가리키는 점. null이면 아무것도 그리지 않는다 */
  index: number | null;
  /** 손가락이 가리키는 점이 바뀔 때(손을 떼면 null) 부른다 */
  onIndexChange: (index: number | null) => void;
};

/**
 * 그래프 위에 겹쳐 손가락 자리를 가리키는 층. 옆으로 끌거나 잠깐 누르고 있으면 세로선과 점이 나온다.
 * 손가락이 움직일 때 이 층과 값 글자만 다시 그리고 그래프는 그대로 두어서 끌어도 늦지 않는다.
 * 위아래로 끌면 값을 보여 주지 않고 화면 스크롤에 넘긴다.
 */
export function ChartPointer({
  count,
  width,
  height,
  plotTop = 0,
  color,
  yAt,
  index,
  onIndexChange,
}: ChartPointerProps) {
  const active = useRef(false);
  const lastIndex = useRef<number | null>(null);
  const start = useRef({ pageX: 0, pageY: 0, locationX: 0 });
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  useEffect(() => clearHold, []);

  const point = (x: number) => {
    active.current = true;
    const next = pointerIndexAt(x, count, width);
    if (next === lastIndex.current) return;
    lastIndex.current = next;
    onIndexChange(next);
  };
  const hide = () => {
    clearHold();
    active.current = false;
    if (lastIndex.current === null) return;
    lastIndex.current = null;
    onIndexChange(null);
  };

  const handleGrant = (event: GestureResponderEvent) => {
    const { pageX, pageY, locationX } = event.nativeEvent;
    start.current = { pageX, pageY, locationX };
    clearHold();
    holdTimer.current = setTimeout(() => point(start.current.locationX), HOLD_MS);
  };

  const handleMove = (event: GestureResponderEvent) => {
    const { pageX, pageY, locationX } = event.nativeEvent;
    if (active.current) {
      point(locationX);
      return;
    }
    const dx = Math.abs(pageX - start.current.pageX);
    const dy = Math.abs(pageY - start.current.pageY);
    if (dx >= DRAG_START && dx > dy) {
      clearHold();
      point(locationX);
    } else if (dy >= DRAG_START) {
      // 위아래로 끄는 중이다. 화면이 스크롤되니 기다리던 값 보기를 그만둔다
      clearHold();
    }
  };

  const x = index === null ? 0 : (width / Math.max(count - 1, 1)) * index;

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
            testID="chart-pointer-dot"
            style={[
              styles.dot,
              { left: x - DOT_SIZE / 2, top: yAt(index) - DOT_SIZE / 2, backgroundColor: color },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
  strip: { position: 'absolute', width: 1 },
  dot: { position: 'absolute', width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
});
