import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/** 탭 줄 높이. 사용자가 준 인스타그램 캡처(3배, 폭 924px)에서 약 112px을 360pt 폭으로 옮긴 값 */
const TAB_BAR_HEIGHT = 44;
/** 밑줄 길이는 탭 한 칸의 2/3이고 칸 가운데에 둔다(같은 캡처에서 308px 칸에 밑줄 약 205px) */
const UNDERLINE_RATIO = 2 / 3;
/** 밑줄 두께(같은 캡처 기준) */
const UNDERLINE_HEIGHT = 1.5;

type FollowTabBarProps = {
  /** "191 팔로워"처럼 숫자와 이름표를 합친 문구 */
  labels: readonly string[];
  /** 지금 탭 */
  index: number;
  /** 아래 가로 목록의 스크롤 위치. 밑줄이 손가락을 따라 움직인다 */
  scrollX: Animated.Value;
  /** 가로 목록 한 장의 폭(= 탭 줄 폭) */
  pageWidth: number;
  onPress: (index: number) => void;
};

export function FollowTabBar({ labels, index, scrollX, pageWidth, onPress }: FollowTabBarProps) {
  const { colors } = useTheme();
  const tabWidth = pageWidth / labels.length;
  const underlineWidth = tabWidth * UNDERLINE_RATIO;
  // 가로 목록이 한 장(pageWidth) 넘어갈 때 밑줄은 한 칸(tabWidth) 옮긴다
  const translateX = Animated.add(
    Animated.multiply(scrollX, labels.length > 0 ? 1 / labels.length : 0),
    (tabWidth - underlineWidth) / 2,
  );

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { borderBottomColor: colors.border }]}>
      {labels.map((label, i) => (
        <Pressable
          key={label}
          accessibilityRole="tab"
          accessibilityState={{ selected: i === index }}
          onPress={() => onPress(i)}
          style={styles.tab}
        >
          <AppText
            variant="s"
            tone={i === index ? 'primary' : 'secondary'}
            numberOfLines={1}
            style={{ fontFamily: fontFamily.semiBold }}
          >
            {label}
          </AppText>
        </Pressable>
      ))}
      <Animated.View
        testID="follow-tab-underline"
        style={[
          styles.underline,
          { width: underlineWidth, backgroundColor: colors.text, transform: [{ translateX }] },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  underline: { position: 'absolute', left: 0, bottom: 0, height: UNDERLINE_HEIGHT },
});
