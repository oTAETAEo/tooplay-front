import {
  createBaseTabProps,
  createStandardRouterNavigator,
  TabRouter,
  type NavigatorContentProps,
} from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { clampPageDrag, pageSwipeActiveOffsetX, pageSwipeTarget } from '@/shared/lib/page-swipe';

import { TabPagerContext, type TabPagerControl } from './tab-pager-swipe';

/** 놓은 뒤 옆 탭(또는 제자리)으로 가는 시간(ms). 인스타그램 녹화(2026-12-13)에서 놓고 멈출 때까지 약 0.25초 */
const SETTLE_MS = 250;

type PagerTabsTabBarArgs = {
  /** 지금 탭의 라우트 이름(index, search, …) */
  activeName: string;
  /** 탭 바에서 누른 탭으로 간다. 누를 때는 미끄러지지 않고 바로 바뀐다(인스타그램처럼) */
  onPress: (name: string) => void;
};

type PagerTabsProps = {
  /** 화면 아래에 붙일 탭 바. 화면 위에 겹치지 않는다(ADR-0007) */
  renderTabBar: (args: PagerTabsTabBarArgs) => ReactNode;
};

type PagerTabsContentProps = NavigatorContentProps<
  object,
  Record<string, never>,
  PagerTabsProps,
  ReturnType<typeof createBaseTabProps>
>;

/**
 * 탭 화면들을 화면 폭만큼 떨어뜨려 나란히 두고, 화면이 내준 곳(useTabPagerSwipe)을 끌면 손가락을 따라
 * 옆 탭이 들어오는 아래 탭 틀(ADR-0015). 탭은 처음 갈 때 그리고(끌기 시작할 때는 옆 탭을 미리 그린다),
 * 한 번 그린 탭은 옆에 남겨 둔다(expo-router 탭 상태가 그 탭들을 들고 있다). 보이지 않는 탭은 누를 수 없고
 * 스크린 리더도 건너뛴다.
 */
function PagerTabsContent({
  state,
  descriptors,
  actions,
  renderTabBar,
  routeNames,
  preload,
}: PagerTabsContentProps) {
  const { width } = useWindowDimensions();
  // expo-router의 탭 상태에는 가 본 탭(과 미리 그린 탭)만 들어 있다. 자리는 선언한 탭 순서(routeNames)로 정한다
  const activeName = state.routes[state.index]?.name ?? routeNames[0] ?? '';
  const index = Math.max(0, routeNames.indexOf(activeName));
  const count = routeNames.length;

  // 넘기기 위치(pt). -index * 화면 폭이면 index번째 탭이 화면에 있다
  const offset = useSharedValue(-index * width);
  // 끌어 넘겨 이미 그 탭으로 미끄러지는 중이면 그 탭 번호. 탭 바를 눌러 바뀔 때와 나눈다
  const swipedTo = useSharedValue(-1);
  useEffect(() => {
    if (swipedTo.get() === index) {
      swipedTo.set(-1);
      return;
    }
    offset.set(-index * width);
  }, [index, width, offset, swipedTo]);

  const control: TabPagerControl = {
    activeOffsetX: pageSwipeActiveOffsetX(index, count),
    begin: () => {
      // 옆 탭을 미리 그려(PRELOAD) 끌기 시작하자마자 보이게 한다. 이미 있으면 다시 하지 않는다
      for (const name of [routeNames[index - 1], routeNames[index + 1]]) {
        if (name && !state.routes.some((route) => route.name === name)) preload(name);
      }
    },
    update: (translationX) => {
      offset.set(-index * width + clampPageDrag(index, count, translationX, width));
    },
    end: (translationX, velocityX) => {
      const target = pageSwipeTarget(index, count, translationX, velocityX, width);
      offset.set(
        withTiming(-target * width, { duration: SETTLE_MS, easing: Easing.out(Easing.cubic) }),
      );
      const name = routeNames[target];
      if (target === index || !name) return;
      swipedTo.set(target);
      actions.navigate(name);
    },
  };

  return (
    <TabPagerContext.Provider value={control}>
      <View style={styles.root}>
        <View style={styles.pages}>
          {state.routes.map((route, routeIndex) => (
            <TabPage
              key={route.key}
              testID={`tab-page-${route.name}`}
              index={routeNames.indexOf(route.name)}
              focused={routeIndex === state.index}
              offset={offset}
            >
              {descriptors[route.key]?.render()}
            </TabPage>
          ))}
        </View>
        {renderTabBar({
          activeName,
          onPress: (name) => {
            if (name !== activeName) actions.navigate(name);
          },
        })}
      </View>
    </TabPagerContext.Provider>
  );
}

type TabPageProps = {
  testID: string;
  index: number;
  focused: boolean;
  offset: SharedValue<number>;
  children: ReactNode;
};

function TabPage({ testID, index, focused, offset, children }: TabPageProps) {
  const { width } = useWindowDimensions();
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: index * width + offset.value }],
  }));
  return (
    <Animated.View
      testID={testID}
      style={[StyleSheet.absoluteFill, focused && styles.focused, style]}
      pointerEvents={focused ? 'auto' : 'none'}
      accessibilityElementsHidden={!focused}
      importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </Animated.View>
  );
}

/** 손가락으로 끌어 넘기는 아래 탭. app/(tabs)/_layout.tsx가 Tabs 대신 쓴다 */
export const PagerTabs = createStandardRouterNavigator(PagerTabsContent, TabRouter, {
  createProps: createBaseTabProps,
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  pages: { flex: 1, overflow: 'hidden' },
  focused: { zIndex: 1 },
});
