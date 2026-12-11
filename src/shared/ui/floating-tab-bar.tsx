import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, radius, useTheme } from '@/shared/theme';

import { Icon, type IconName } from './icon';

/**
 * 화면 아래에 떠 있는 둥근 탭 바(docs/design/tab-bar-mockup.png).
 * 기능을 모르는 공용 부품이다. 탭 목록과 지금 탭을 받아 그리고, 누른 탭의 key만 알린다.
 */

export type FloatingTabItem = {
  key: string;
  icon: IconName;
  /** 스크린 리더가 읽는 탭 이름. 화면에는 글자를 쓰지 않는다(시안) */
  label: string;
};

/** 바 높이. 시안(홈 프레임 1000px ≈ 360pt)에서 바가 약 130px ≈ 47pt라 터치 영역을 넉넉히 잡았다 */
export const FLOATING_TAB_BAR_HEIGHT = 56;
/** 바와 화면 아래(안전 영역 위) 사이 */
const BOTTOM_GAP = 8;
/** 시안 아이콘 크기(약 60px ÷ 2.78) */
const ICON_SIZE = 28;

/** 목록의 아래 여백. 마지막 글이 탭 바 뒤에 숨지 않게 한다 */
export function useFloatingTabBarInset() {
  const insets = useSafeAreaInsets();
  return FLOATING_TAB_BAR_HEIGHT + BOTTOM_GAP + insets.bottom + BOTTOM_GAP;
}

type FloatingTabBarProps = {
  items: FloatingTabItem[];
  activeKey: string;
  onPress: (key: string) => void;
};

export function FloatingTabBar({ items, activeKey, onPress }: FloatingTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tabbar"
      style={[
        styles.bar,
        {
          bottom: insets.bottom + BOTTOM_GAP,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
    >
      {items.map((item) => {
        const selected = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            onPress={() => onPress(item.key)}
            style={styles.tab}
          >
            <Icon
              name={item.icon}
              size={ICON_SIZE}
              color={selected ? colors.accent : colors.text}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: layout.screenMargin,
    right: layout.screenMargin,
    height: FLOATING_TAB_BAR_HEIGHT,
    flexDirection: 'row',
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
