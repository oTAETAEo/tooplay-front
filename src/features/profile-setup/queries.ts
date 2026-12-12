import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { meKeys } from '@/shared/api/me';

import { completeSignupWithProfile, getProfileEditInfo, saveProfileEdit } from './api';
import type { ProfileEditFormInput, ProfileEditFormValues } from './edit-form';
import type { ProfileFormValues } from './schemas';
import type { SignupCredentials } from './types';

export const profileEditKeys = {
  info: () => ['profile-edit'] as const,
};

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

/** 프로필 편집 화면에 채울 내 정보 */
export function useProfileEditInfo() {
  return useQuery({ queryKey: profileEditKeys.info(), queryFn: getProfileEditInfo });
}

/** 프로필 편집 저장. 성공하면 편집 정보를 새 응답으로 바꾸고 내 정보(홈 머리, 프로필 탭)를 다시 부른다 */
export function useSaveProfileEdit() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      initial,
      form,
      hadImage,
    }: {
      initial: ProfileEditFormInput;
      form: ProfileEditFormValues;
      hadImage: boolean;
    }) => saveProfileEdit(initial, form, hadImage),
    onSuccess: (info) => {
      if (info) client.setQueryData(profileEditKeys.info(), info);
      return client.invalidateQueries({ queryKey: meKeys.me() });
    },
    // 사진 삭제는 됐는데 이어진 수정이 실패하면 서버만 바뀐 상태라, 두 캐시를 서버 값으로 다시 맞춘다
    onError: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: profileEditKeys.info() }),
        client.invalidateQueries({ queryKey: meKeys.me() }),
      ]),
  });
}
