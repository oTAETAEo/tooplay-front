import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FloatingTabBar, type FloatingTabItem } from '@/shared/ui';

/** 로그인 뒤 화면들. 아래에 떠 있는 탭 바로 오간다(ADR-0007). 순서는 시안(tab-bar-mockup) 그대로 */
const TABS = [
  { key: 'index', icon: 'home', labelKey: 'common.tabs.home' },
  { key: 'search', icon: 'search', labelKey: 'common.tabs.search' },
  { key: 'shok', icon: 'motionPlay', labelKey: 'common.tabs.shok' },
  { key: 'profile', icon: 'personFill', labelKey: 'common.tabs.profile' },
  { key: 'records', icon: 'records', labelKey: 'common.tabs.records' },
] as const;

export default function TabsLayout() {
  const { t } = useTranslation();
  const items: FloatingTabItem[] = TABS.map((tab) => ({
    key: tab.key,
    icon: tab.icon,
    label: t(tab.labelKey),
  }));

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigateToTab }) => (
        <FloatingTabBar
          items={items}
          activeKey={state.routes[state.index]?.name ?? 'index'}
          onPress={(name) => {
            const route = state.routes.find((r) => r.name === name);
            if (route) navigateToTab(route.key);
          }}
        />
      )}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.key} name={tab.key} />
      ))}
    </Tabs>
  );
}
