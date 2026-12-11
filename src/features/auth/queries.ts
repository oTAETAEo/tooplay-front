import { useMutation } from '@tanstack/react-query';

import { signInWithProvider } from './social-login';
import type { SocialProvider } from './types';

/** 소셜 로그인(기기 로그인 창 → 서버 로그인 → 세션 반영) */
export function useSocialLogin() {
  return useMutation({
    mutationFn: (provider: SocialProvider) => signInWithProvider(provider),
  });
}
