import { useTranslation } from 'react-i18next';

import { getErrorMessage } from '@/shared/i18n';

import { AppText } from './app-text';
import { StateButton } from './state-button';
import { StateLayout } from './state-layout';

type ErrorViewProps = {
  error: unknown;
  /** 보통 useQuery의 refetch. 없으면 버튼을 그리지 않는다 */
  onRetry?: () => void;
  /** 버튼 문구. 없으면 "다시 시도" */
  actionLabel?: string;
};

/** 불러오기 실패. 문구는 에러 코드로 찾는다(ADR-0005). */
export function ErrorView({ error, onRetry, actionLabel }: ErrorViewProps) {
  const { t } = useTranslation();

  return (
    <StateLayout>
      <AppText variant="m" style={{ textAlign: 'center' }}>
        {getErrorMessage(error)}
      </AppText>
      {onRetry && <StateButton label={actionLabel ?? t('common.retry')} onPress={onRetry} />}
    </StateLayout>
  );
}
