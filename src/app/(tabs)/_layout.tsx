import { useTranslation } from 'react-i18next';

import { BottomTabBar, type BottomTabItem } from '@/shared/ui';
import { PagerTabs } from '@/shared/ui/pager-tabs';

/**
 * 로그인 뒤 화면들. 화면 아래에 붙은 탭 바로 오간다(ADR-0007). 순서는 시안(tab-bar-mockup) 그대로.
 * 화면이 TabSwipeArea로 내준 곳(내 프로필 머리, 홈·쇽 글의 작성자 줄 등)을 옆으로 끌면 손가락을 따라
 * 옆 탭으로 넘어간다(ADR-0015)
 */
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
    <PagerTabs
      renderTabBar={({ activeName, onPress }) => (
        <BottomTabBar
          items={items}
          activeKey={activeName}
          // 쇽은 화면 가득 어두운 미디어라 탭 바도 어둡게 한다(라이트, 다크 모드와 상관없이)
          appearance={activeName === 'shok' ? 'media' : 'default'}
          onPress={onPress}
        />
      )}
    >
      {TABS.map((tab) => (
        <PagerTabs.Screen key={tab.key} name={tab.key} />
      ))}
    </PagerTabs>
  );
}
