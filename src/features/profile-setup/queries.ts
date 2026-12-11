import { useMutation } from '@tanstack/react-query';

import { completeSignupWithProfile } from './api';
import type { ProfileFormValues } from './schemas';
import type { SignupCredentials } from './types';

/** 사진 업로드와 가입 완료. 서버 데이터를 읽지 않는 요청이라 쿼리 키가 없다 */
export function useCompleteSignup() {
  return useMutation({
    mutationFn: ({
      credentials,
      form,
    }: {
      credentials: SignupCredentials;
      form: ProfileFormValues;
    }) => completeSignupWithProfile(credentials, form),
  });
}
