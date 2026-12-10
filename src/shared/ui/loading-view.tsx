import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { useTheme } from '@/shared/theme';

import { StateLayout } from './state-layout';

/** 처음 불러오는 중(useQuery의 isPending). 이미 데이터가 있는 새로고침에는 쓰지 않는다. */
export function LoadingView() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <StateLayout>
      <ActivityIndicator
        size="large"
        color={colors.primary}
        accessibilityLabel={t('common.loading')}
      />
    </StateLayout>
  );
}
