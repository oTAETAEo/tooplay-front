import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { useForm, useFormState, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { ErrorView, LoadingView, PrimaryButton, useToast } from '@/shared/ui';

import { ProfileForm } from './components/profile-form';
import { ProfileFormHeader } from './components/profile-form-header';
import {
  hasProfileChanges,
  profileEditFormSchema,
  toEditFormValues,
  type ProfileEditFormInput,
  type ProfileEditFormValues,
} from './edit-form';
import { isOptionField, isOptionValue, type OptionField } from './options';
import { useProfileEditInfo, useSaveProfileEdit } from './queries';
import { resolveSubmitError, type ProfileFormErrorKey } from './submit-error';
import type { ProfileEditInfo } from './types';
import { useProfilePhotoPicker } from './use-profile-photo-picker';

/** 프로필 편집. 내 정보를 받아 오는 동안과 실패는 여기서, 폼은 받은 뒤에 그린다 */
export function ProfileEditScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const info = useProfileEditInfo();

  if (info.data) return <EditForm info={info.data} />;
  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <ProfileFormHeader title={t('profileSetup.edit.title')} />
      {info.isError ? <ErrorView error={info.error} onRetry={info.refetch} /> : <LoadingView />}
    </View>
  );
}

function EditForm({ info }: { info: ProfileEditInfo }) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const save = useSaveProfileEdit();
  // 폼을 처음 만들 때의 서버 값. 저장해서 서버 값이 바뀌어도 이 화면은 곧 닫히므로 그대로 둔다
  const [initial] = useState(() => toEditFormValues(info));
  const [saved, setSaved] = useState(false);
  // 막기 해제가 화면에 퍼지기 전에 back()이 불려도 확인 창이 뜨지 않게, 저장 성공을 ref로도 들고 있다
  const savedRef = useRef(false);

  const { control, handleSubmit, setValue, setError, clearErrors } = useForm<
    ProfileEditFormInput,
    unknown,
    ProfileEditFormValues
  >({
    resolver: zodResolver(profileEditFormSchema),
    defaultValues: initial,
  });
  const values = useWatch({ control });
  const { errors } = useFormState({ control, name: 'photo' });
  const pickPhoto = useProfilePhotoPicker((photo) => {
    setValue('photo', photo);
    clearErrors('photo');
  });

  const changed = hasProfileChanges(initial, values as ProfileEditFormInput);
  const photoUri = values.photo?.uri ?? (values.removePhoto ? null : info.profileImage);

  // 저장이 끝나 막기가 풀린 다음에 닫는다(막은 채로 닫으면 확인 창이 뜬다)
  useEffect(() => {
    if (saved) router.back();
  }, [saved, router]);

  // 나갈 때는 repeat()을 부른다. 막기를 먼저 풀고 막았던 이동을 다시 보낸다.
  // navigation.dispatch(data.action)를 바로 부르면 아직 막혀 있어 확인 창이 다시 뜬다
  usePreventRemove(changed && !saved, ({ repeat }) => {
    if (savedRef.current) {
      repeat();
      return;
    }
    Alert.alert(t('profileSetup.edit.leaveTitle'), undefined, [
      { text: t('profileSetup.edit.keepEditing'), style: 'cancel' },
      {
        text: t('profileSetup.edit.leave'),
        style: 'destructive',
        onPress: repeat,
      },
    ]);
  });

  // 선택 시트가 "선택완료"로 돌아오며 넘긴 값(field, value)을 폼에 넣는다
  const params = useLocalSearchParams<{ field?: string; value?: string }>();
  useEffect(() => {
    const { field, value } = params;
    if (isOptionField(field) && isOptionValue(field, value)) {
      setValue(field, value as ProfileEditFormInput[OptionField]);
    }
  }, [params, setValue]);

  const errorText = (message?: string) =>
    message ? t(`profileSetup.errors.${message as ProfileFormErrorKey}`) : undefined;

  const openOption = (field: OptionField) => {
    router.push({
      pathname: '/profile-edit/[option]',
      params: { option: field, value: String(values[field]) },
    });
  };

  // 보이는 사진이 있으면 앨범과 기본 사진 중에 고르게 하고, 없으면 바로 앨범을 연다
  const onPhotoPress = () => {
    if (!photoUri) {
      pickPhoto();
      return;
    }
    Alert.alert(t('profileSetup.photo.menuTitle'), undefined, [
      { text: t('profileSetup.photo.chooseFromLibrary'), onPress: pickPhoto },
      {
        text: t('profileSetup.photo.removePhoto'),
        style: 'destructive',
        onPress: () => {
          setValue('photo', null);
          // 서버에 사진이 있었을 때만 내린다. 없던 사진이면 새로 고른 것만 버리고 바뀐 것이 없다
          setValue('removePhoto', info.profileImage !== null);
          clearErrors('photo');
        },
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const onSubmit = async (form: ProfileEditFormValues) => {
    try {
      await save.mutateAsync({ initial, form, hadImage: info.profileImage !== null });
      toast.show(t('profileSetup.edit.saved'));
      savedRef.current = true;
      setSaved(true);
    } catch (error) {
      // 백엔드 에러를 해당 칸(닉네임, 상태 메시지, 사진) 아래에 보이고, 토스트로도 알린다
      const resolved = resolveSubmitError(error, {
        hadPhoto: form.photo !== null,
        inSignup: false,
      });
      resolved.fields.forEach(({ name, key }, index) =>
        setError(name, { message: key }, { shouldFocus: index === 0 }),
      );
      toast.show(resolved.toast);
    }
  };
  const submit = () => handleSubmit(onSubmit)();

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <StatusBar style="dark" />
      <ProfileFormHeader title={t('profileSetup.edit.title')} />
      <ProfileForm
        control={control}
        photoUri={photoUri}
        photoError={errorText(errors.photo?.message)}
        onPhotoPress={onPhotoPress}
        email={info.email ? { address: info.email, verified: info.isOAuthAccount } : null}
        onOpenOption={openOption}
        footer={
          <PrimaryButton
            label={t('profileSetup.edit.save')}
            onPress={submit}
            disabled={!changed || save.isPending || saved}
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
