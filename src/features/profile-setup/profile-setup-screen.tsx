import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useForm, useFormState, useWatch, type FieldErrors } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { PrimaryButton, useToast } from '@/shared/ui';

import { ProfileForm } from './components/profile-form';
import { ProfileFormHeader } from './components/profile-form-header';
import { isOptionField, isOptionValue, type OptionField } from './options';
import { useCompleteSignup } from './queries';
import {
  DEFAULT_PROFILE_FORM,
  profileFormSchema,
  type ProfileFormInput,
  type ProfileFormValues,
} from './schemas';
import { resolveSubmitError, type ProfileFormErrorKey } from './submit-error';
import type { SignupCredentials } from './types';
import { useProfilePhotoPicker } from './use-profile-photo-picker';

export type SignupTokens = { accessToken: string; refreshToken?: string | null };

type ProfileSetupScreenProps = {
  /** 소셜 로그인 응답(신규 회원). 아직 연결 전이면 null */
  credentials: SignupCredentials | null;
  /** 가입이 끝나 받은 토큰을 저장한다(로그인 상태가 된다) */
  onSignupComplete: (tokens: SignupTokens) => Promise<void>;
};

export function ProfileSetupScreen({ credentials, onSignupComplete }: ProfileSetupScreenProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const completeSignup = useCompleteSignup();

  const { control, handleSubmit, setValue, setError, clearErrors } = useForm<
    ProfileFormInput,
    unknown,
    ProfileFormValues
  >({
    resolver: zodResolver(profileFormSchema),
    defaultValues: DEFAULT_PROFILE_FORM,
  });
  const values = useWatch({ control });
  const { errors } = useFormState({ control, name: 'photo' });
  const pickPhoto = useProfilePhotoPicker((photo) => {
    setValue('photo', photo);
    clearErrors('photo');
  });

  // 선택 시트가 "선택완료"로 돌아오며 넘긴 값(field, value)을 폼에 넣는다
  const params = useLocalSearchParams<{ field?: string; value?: string }>();
  useEffect(() => {
    const { field, value } = params;
    if (isOptionField(field) && isOptionValue(field, value)) {
      setValue(field, value as ProfileFormInput[OptionField]);
    }
  }, [params, setValue]);

  const errorText = (message?: string) =>
    message ? t(`profileSetup.errors.${message as ProfileFormErrorKey}`) : undefined;

  const openOption = (field: OptionField) => {
    router.push({
      pathname: '/profile-setup/[option]',
      params: { option: field, value: String(values[field]) },
    });
  };

  const submit = handleSubmit(
    async (form) => {
      if (!credentials) {
        toast.show(t('profileSetup.noSignupSession'));
        return;
      }
      try {
        const result = await completeSignup.mutateAsync({ credentials, form });
        await onSignupComplete({
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        });
      } catch (error) {
        // 백엔드 에러를 해당 칸(닉네임, 상태 메시지, 사진) 아래에 보이고, 토스트로도 알린다
        const resolved = resolveSubmitError(error, {
          hadPhoto: form.photo !== null,
          inSignup: true,
        });
        resolved.fields.forEach(({ name, key }, index) =>
          setError(name, { message: key }, { shouldFocus: index === 0 }),
        );
        toast.show(resolved.toast);
      }
    },
    // 버튼은 화면 맨 아래라 입력칸 에러가 안 보일 수 있다. 토스트로도 알린다
    (errors: FieldErrors<ProfileFormInput>) => {
      const first = Object.values(errors)[0]?.message;
      if (typeof first === 'string') toast.show(errorText(first) ?? '');
    },
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <StatusBar style="dark" />
      <ProfileFormHeader title={t('profileSetup.title')} />
      <ProfileForm
        control={control}
        photoUri={values.photo?.uri ?? null}
        photoError={errorText(errors.photo?.message)}
        onPhotoPress={pickPhoto}
        email={credentials?.email ? { address: credentials.email, verified: true } : null}
        onOpenOption={openOption}
        footer={
          <PrimaryButton
            label={t('profileSetup.submit')}
            onPress={submit}
            disabled={completeSignup.isPending}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
