import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { usePostProcessingWatcher } from '@/shared/api/post-processing';

import { useToast } from './toast';

/**
 * 새 미디어를 올려 처리 중인 글의 상태를 앱 어디에서든 계속 묻는다. 화면은 그리지 않는다.
 * 수정 화면은 저장하면 바로 닫히므로 루트(app/_layout.tsx)에서 로그인한 동안 돌린다. 처리에 실패하면 토스트로 알린다.
 */
export function PostProcessingWatcher() {
  const { t } = useTranslation();
  const toast = useToast();
  const onFailed = useCallback(() => toast.show(t('common.postProcessingFailed')), [toast, t]);
  usePostProcessingWatcher(onFailed);
  return null;
}
