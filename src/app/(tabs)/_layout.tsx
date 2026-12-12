import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { BottomTabBar, type BottomTabItem } from '@/shared/ui';

/** 로그인 뒤 화면들. 화면 아래에 붙은 탭 바로 오간다(ADR-0007). 순서는 시안(tab-bar-mockup) 그대로 */
const TABS = [
  { key: 'index', icon: 'home', labelKey: 'common.tabs.home' },
  { key: 'search', icon: 'search', labelKey: 'common.tabs.search' },
  { key: 'shok', icon: 'motionPlay', labelKey: 'common.tabs.shok' },
  { key: 'profile', icon: 'personFill', labelKey: 'common.tabs.profile' },
  { key: 'records', icon: 'records', labelKey: 'common.tabs.records' },
] as const;

export default function TabsLayout() {
  const { t } = useTranslation();
  const items: BottomTabItem[] = TABS.map((tab) => ({
    key: tab.key,
    icon: tab.icon,
    label: t(tab.labelKey),
  }));

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigateToTab }) => {
        const activeKey = state.routes[state.index]?.name ?? 'index';
        return (
          <BottomTabBar
            items={items}
            activeKey={activeKey}
            // 쇽은 화면 가득 어두운 미디어라 탭 바도 어둡게 한다(라이트, 다크 모드와 상관없이)
            appearance={activeKey === 'shok' ? 'media' : 'default'}
            onPress={(name) => {
              const route = state.routes.find((r) => r.name === name);
              if (route) navigateToTab(route.key);
            }}
          />
        );
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.key} name={tab.key} />
      ))}
    </Tabs>
  );
}
