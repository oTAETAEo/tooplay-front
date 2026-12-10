import { useTranslation } from 'react-i18next';

import { AppText, Screen } from '@/shared/ui';

// TODO: 홈 시안이 나오면 바꾼다. 지금은 로그인 후 도착 화면 자리만 잡아 둔다.
export function HomeScreen() {
  const { t } = useTranslation();

  return (
    <Screen>
      <AppText variant="l">{t('home.title')}</AppText>
    </Screen>
  );
}
