import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { useTheme } from '@/shared/theme';
import { Icon, type IconName } from '@/shared/ui';

import type { ProfileGridTab } from '../types';
import { GRID_TAB_ORDER } from './grid-swipe';

/*
 * 아래 수치는 사용자가 준 인스타그램 프로필 캡처(폭 924px, 2026-12-13)에서 잰 값을 360pt 폭으로 옮겼다(1px ≈ 0.39pt).
 * 캡처는 격자·릴스·태그 세 탭이고, 태그 탭은 빼고 두 탭으로 나눈다.
 */

/** 탭 줄 높이. 머리 버튼 아래 틈(spacing.sm)과 합쳐 버튼 아래에서 구분선까지 약 48pt(캡처 122px)가 된다 */
export const GRID_TAB_BAR_HEIGHT = 40;
/** 탭 아이콘 크기. 캡처의 아이콘은 약 19pt(49px) 높이라 Material Symbols 24 상자(그림 18~20pt)로 맞춘다 */
const TAB_ICON_SIZE = 24;
/** 밑줄 길이는 화면 폭의 138/924(360pt에서 약 54pt)로, 탭 칸 가운데에 둔다 */
const UNDERLINE_WIDTH_RATIO = 138 / 924;
/** 밑줄 두께(캡처 약 4.5px) */
const UNDERLINE_HEIGHT = 1.75;

const TABS: { tab: ProfileGridTab; icon: IconName; activeIcon: IconName }[] = [
  { tab: 'all', icon: 'gridOn', activeIcon: 'gridOnFill' },
  { tab: 'shok', icon: 'motionPlay', activeIcon: 'motionPlayFill' },
];

type GridTabsProps = {
  tab: ProfileGridTab;
  onChange: (tab: ProfileGridTab) => void;
  /**
   * 격자 넘기기 위치(pt, ProfileView). 0이면 전체, -화면 폭이면 쇽 격자가 보인다.
   * 밑줄은 이 값을 따라 격자를 끄는 동안 손가락과 함께 움직인다
   */
  pagerOffset: SharedValue<number>;
};

/**
 * 프로필 격자 위의 전체 | 쇽 탭(인스타그램 프로필의 격자 | 릴스 탭처럼 아이콘만 둔다).
 * 고른 탭은 채운 아이콘과 본문 색, 아니면 빈 아이콘과 보조 색이고, 고른 탭 아래에 짧은 밑줄을 붙인다.
 */
export function GridTabs({ tab, onChange, pagerOffset }: GridTabsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const underlineWidth = width * UNDERLINE_WIDTH_RATIO;
  // 탭 줄은 화면 폭을 탭 수로 나눈다. 밑줄은 보이는 격자 순서 번호(0이 전체)번째 칸 가운데에 둔다
  const tabWidth = width / GRID_TAB_ORDER.length;
  const underlineStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (-pagerOffset.value / width) * tabWidth + (tabWidth - underlineWidth) / 2 },
    ],
  }));

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { borderBottomColor: colors.border }]}>
      {TABS.map((item) => {
        const selected = item.tab === tab;
        return (
          <Pressable
            key={item.tab}
            testID={`profile-grid-tab-${item.tab}`}
            accessibilityRole="tab"
            accessibilityLabel={t(`profile.tabs.${item.tab}`)}
            accessibilityState={{ selected }}
            onPress={() => onChange(item.tab)}
            style={styles.tab}
          >
            <Icon
              name={selected ? item.activeIcon : item.icon}
              size={TAB_ICON_SIZE}
              color={selected ? colors.text : colors.textSecondary}
            />
          </Pressable>
        );
      })}
      <Animated.View
        testID="profile-grid-tab-underline"
        pointerEvents="none"
        style={[
          styles.underline,
          { width: underlineWidth, backgroundColor: colors.text },
          underlineStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: GRID_TAB_BAR_HEIGHT,
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // 구분선 위에 겹쳐 그린다(캡처에서 밑줄 아래 끝이 구분선에 닿는다)
  underline: {
    position: 'absolute',
    left: 0,
    bottom: -StyleSheet.hairlineWidth,
    height: UNDERLINE_HEIGHT,
  },
});
