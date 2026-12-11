import { useTranslation } from 'react-i18next';

import { EmptyView, Screen } from '@/shared/ui';

// 시안이 나오면 기능 폴더를 만들어 바꾼다(홈 다음에 탭 하나씩).
export default function ComingSoonRoute() {
  const { t } = useTranslation();
  return (
    <Screen>
      <EmptyView title={t('common.comingSoon')} />
    </Screen>
  );
}
