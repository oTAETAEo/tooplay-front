import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/shared/theme';

import { Icon, type IconName } from './icon';

/**
 * 화면 아래에 붙은 탭 바(인스타그램처럼). 화면 위에 떠 있지 않으니 목록이 바 뒤로 비치지 않고,
 * 탭 화면은 바 위 공간만 쓴다. 기능을 모르는 공용 부품이다. 탭 목록과 지금 탭을 받아 그리고, 누른 탭의 key만 알린다.
 */

export type BottomTabItem = {
  key: string;
  icon: IconName;
  /** 스크린 리더가 읽는 탭 이름. 화면에는 글자를 쓰지 않는다(시안) */
  label: string;
};

/** 아이콘 줄 높이(안전 영역 제외). iOS 기본 탭 바 높이(49)에 맞춰 터치 영역을 잡았다 */
const BAR_HEIGHT = 50;
/** 시안 아이콘 크기(약 60px ÷ 2.78) */
const ICON_SIZE = 28;

type BottomTabBarProps = {
  items: BottomTabItem[];
  activeKey: string;
  onPress: (key: string) => void;
  /**
   * default: 흰 바탕(테마를 따름). media: 쇽처럼 어두운 미디어 화면 아래에 붙을 때의 어두운 바탕.
   * media는 라이트, 다크 모드와 상관없이 항상 어둡다(사용자 결정, 2026-12-12)
   */
  appearance?: 'default' | 'media';
};

export function BottomTabBar({
  items,
  activeKey,
  onPress,
  appearance = 'default',
}: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const media = appearance === 'media';
  const background = media ? colors.mediaBackground : colors.surface;
  const border = media ? colors.mediaBorder : colors.border;
  const iconColor = media ? colors.textInverse : colors.text;

  return (
    <View
      testID="bottom-tab-bar"
      accessibilityRole="tabbar"
      style={[
        styles.bar,
        {
          paddingBottom: insets.bottom,
          backgroundColor: background,
          borderTopColor: border,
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
              testID={`tab-icon-${item.key}`}
              name={item.icon}
              size={ICON_SIZE}
              color={selected ? colors.accent : iconColor}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
