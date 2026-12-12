import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './icon';

/** 점 한 개의 지름과 점 사이 간격(pt). 홈 피드, 쇽, 글 상세가 같은 값을 쓴다 */
const DOT_SIZE = 6;
const DOT_GAP = 4;
/** 마지막 점 대신 그리는 아이콘의 한 변(pt). 모양이 알아보이면서 점 줄 높이를 크게 넘지 않는 크기 */
const LAST_ICON_SIZE = 10;

type PageDotsProps = {
  /** 전체 장 수. 한 장 이하면 아무것도 그리지 않는다 */
  count: number;
  /** 지금 보이는 장(0부터) */
  index: number;
  activeColor: string;
  inactiveColor: string;
  /** 사진 위에 겹칠 때 밝은 사진에서도 점이 보이도록 까는 그림자 색 */
  shadowColor?: string;
  /** 마지막 장이 다른 종류(홈 피드의 경로 지도)일 때 마지막 점 대신 그릴 아이콘 */
  lastIcon?: IconName;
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
  lastIcon,
  style,
  testID,
}: PageDotsProps) {
  if (count < 2) return null;

  return (
    <View testID={testID} pointerEvents="none" style={[styles.row, style]}>
      {Array.from({ length: count }, (_, i) => {
        const color = i === index ? activeColor : inactiveColor;
        if (lastIcon && i === count - 1) {
          return (
            <View key={i} style={shadowColor ? [styles.shadow, { shadowColor }] : null}>
              <Icon
                name={lastIcon}
                size={LAST_ICON_SIZE}
                color={color}
                testID={testID && `${testID}-last-icon`}
              />
            </View>
          );
        }
        return (
          <View
            key={i}
            style={[
              styles.dot,
              shadowColor ? [styles.shadow, { shadowColor }] : null,
              { backgroundColor: color },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: DOT_GAP },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
  shadow: {
    shadowOpacity: 1,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 0 },
    elevation: 2,
  },
});
