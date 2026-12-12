import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** 점 한 개의 지름과 점 사이 간격(pt). 홈 피드, 쇽, 글 상세가 같은 값을 쓴다 */
const DOT_SIZE = 6;
const DOT_GAP = 4;

type PageDotsProps = {
  /** 전체 장 수. 한 장 이하면 아무것도 그리지 않는다 */
  count: number;
  /** 지금 보이는 장(0부터) */
  index: number;
  activeColor: string;
  inactiveColor: string;
  /** 사진 위에 겹칠 때 밝은 사진에서도 점이 보이도록 까는 그림자 색 */
  shadowColor?: string;
  /** 위치는 쓰는 쪽이 정한다(사진 아래에 붙이기, 사진 위에 겹치기 등) */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** 여러 장을 넘겨 보는 곳에서 지금 몇 번째 장인지 점으로 보여 준다. 터치는 받지 않는다. */
export function PageDots({
  count,
  index,
  activeColor,
  inactiveColor,
  shadowColor,
  style,
  testID,
}: PageDotsProps) {
  if (count < 2) return null;

  return (
    <View testID={testID} pointerEvents="none" style={[styles.row, style]}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            shadowColor ? [styles.shadow, { shadowColor }] : null,
            { backgroundColor: i === index ? activeColor : inactiveColor },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: DOT_GAP },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
  shadow: {
    shadowOpacity: 1,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 0 },
    elevation: 2,
  },
});
