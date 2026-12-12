import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Controller, useForm, useFormState, useWatch, type FieldErrors } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Icon, PrimaryButton, useToast } from '@/shared/ui';

import { FormField } from './components/form-field';
import { GenderSelector } from './components/gender-selector';
import { ProfileAvatar } from './components/profile-avatar';
import { SelectRow } from './components/select-row';
import { SettingsCard } from './components/settings-card';
import { isOptionField, isOptionValue, optionShortLabel, type OptionField } from './options';
import { useCompleteSignup } from './queries';
import {
  DEFAULT_PROFILE_FORM,
  NICKNAME_MAX_LENGTH,
  profileFormSchema,
  STATUS_MESSAGE_MAX_LENGTH,
  type ProfileFormInput,
  type ProfileFormValues,
} from './schemas';
import { resolveSubmitError, type ProfileFormErrorKey } from './submit-error';
import type { SignupCredentials } from './types';
import { useProfilePhotoPicker } from './use-profile-photo-picker';

/**
 * 시안(docs/design/profile-setup-mockup.png, 360 너비 기준) 수치.
 * 이 화면은 좌우 여백이 Layout guide(16)보다 넓은 20이다(입력칸, 카드, 버튼 모두).
 * 시안의 본문 글자는 15pt인데 Type guide에 없는 크기라 S(14)로 쓴다(제목은 L, 안내 문구는 XS).
 */
const SIDE = 20;
/** 상단 바: 높이 48, 뒤로 버튼 터치 영역 44(아이콘 왼쪽 20) */
const HEADER_HEIGHT = 48;
const BACK_TOUCH = 44;
const BACK_LEFT = 10;
/** 상단 바 아래 선에서 사진까지 */
const HEADER_TO_PHOTO = 13;
/** 사진에서 닉네임 줄까지 */
const PHOTO_TO_FORM = 24;
/** 입력 항목 사이 */
const FIELD_GAP = 16;
/** 입력칸 높이 */
const INPUT_HEIGHT = 44;
/** 국가설정과 구분선, 구분선과 공개 설정 카드 사이 */
const SECTION_GAP = 25;
/** 공개 설정 카드와 GPS 카드 사이 */
const CARD_GAP = 12;
/** GPS 카드와 가입완료 버튼 사이 */
const CARDS_TO_BUTTON = 40;
/** 버튼 아래 최소 여백(홈 인디케이터가 없는 기기) */
const BUTTON_BOTTOM = 22;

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
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { colors, radius, typography, scheme } = useTheme();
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

  const optionLabel = (field: OptionField) =>
    optionShortLabel(t, field, String(values[field] ?? DEFAULT_PROFILE_FORM[field]));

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

  const inputStyle = [
    typography.s,
    styles.input,
    { color: colors.text, borderColor: colors.border, borderRadius: radius.md },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top, borderBottomColor: colors.border }]}>
        <View style={styles.headerBar}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            style={styles.back}
          >
            <Icon name="chevronLeft" color={colors.text} />
          </Pressable>
          <AppText variant="l" accessibilityRole="header">
            {t('profileSetup.title')}
          </AppText>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, BUTTON_BOTTOM) }}
      >
        <View style={styles.photo}>
          <ProfileAvatar uri={values.photo?.uri ?? null} onPress={pickPhoto} />
          {errors.photo?.message && (
            <AppText
              variant="xs"
              testID="photo-error"
              accessibilityLiveRegion="polite"
              style={[styles.photoError, { color: colors.danger }]}
            >
              {errorText(errors.photo.message)}
            </AppText>
          )}
        </View>

        <View style={styles.form}>
          <Controller
            control={control}
            name="nickName"
            render={({ field, fieldState }) => (
              <FormField
                label={t('profileSetup.nickName')}
                icon="person"
                error={errorText(fieldState.error?.message)}
                errorTestID="nickName-error"
              >
                <TextInput
                  ref={field.ref}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  maxLength={NICKNAME_MAX_LENGTH}
                  placeholder={t('profileSetup.nickNamePlaceholder')}
                  placeholderTextColor={colors.textDisabled}
                  // 키보드도 화면 모드(가입 흐름은 라이트 고정)에 맞춘다
                  keyboardAppearance={scheme}
                  accessibilityLabel={t('profileSetup.nickName')}
                  returnKeyType="next"
                  style={[inputStyle, fieldState.error && { borderColor: colors.danger }]}
                />
              </FormField>
            )}
          />

          <Controller
            control={control}
            name="statusMsg"
            render={({ field, fieldState }) => (
              <FormField
                label={t('profileSetup.statusMsg')}
                icon="sms"
                error={errorText(fieldState.error?.message)}
                errorTestID="statusMsg-error"
              >
                <TextInput
                  ref={field.ref}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  maxLength={STATUS_MESSAGE_MAX_LENGTH}
                  placeholder={t('profileSetup.statusMsgPlaceholder')}
                  placeholderTextColor={colors.textDisabled}
                  // 키보드도 화면 모드(가입 흐름은 라이트 고정)에 맞춘다
                  keyboardAppearance={scheme}
                  accessibilityLabel={t('profileSetup.statusMsg')}
                  style={[inputStyle, fieldState.error && { borderColor: colors.danger }]}
                />
              </FormField>
            )}
          />

          {credentials?.email && (
            <FormField
              label={t('profileSetup.email')}
              icon="mail"
              hint={t('profileSetup.emailHint')}
              accessory={
                <View style={[styles.verified, { backgroundColor: colors.successSubtle }]}>
                  <Icon name="check" size={14} color={colors.success} />
                  <AppText variant="xs" style={{ color: colors.success }}>
                    {t('profileSetup.emailVerified')}
                  </AppText>
                </View>
              }
            >
              <View
                style={[
                  styles.readonly,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <AppText variant="s" tone="secondary" numberOfLines={1}>
                  {credentials.email}
                </AppText>
              </View>
            </FormField>
          )}

          <FormField label={t('profileSetup.gender')}>
            <Controller
              control={control}
              name="gender"
              render={({ field }) => (
                <GenderSelector value={field.value} onChange={field.onChange} />
              )}
            />
          </FormField>

          <FormField label={t('profileSetup.country')} icon="language">
            <Pressable
              onPress={() => openOption('country')}
              accessibilityRole="button"
              accessibilityLabel={`${t('profileSetup.country')}, ${optionLabel('country')}`}
              style={[
                styles.readonly,
                styles.select,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AppText variant="s">{optionLabel('country')}</AppText>
              <Icon name="keyboardArrowDown" color={colors.textSecondary} />
            </Pressable>
          </FormField>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.cards}>
          <SettingsCard
            title={t('profileSetup.privacy')}
            icon="lockOpenFill"
            iconColor={colors.accent}
            rows={(['profileScope', 'activityScope'] as const).map((field) => ({
              key: field,
              content: (
                <SelectRow
                  label={t(`profileSetup.${field}`)}
                  value={optionLabel(field)}
                  onPress={() => openOption(field)}
                />
              ),
            }))}
          />
          <SettingsCard
            title={t('profileSetup.gpsHide')}
            icon="lockOpenRight"
            iconColor={colors.primary}
            note={t('profileSetup.gpsHideHint')}
            rows={(['gpsHideRangeStart', 'gpsHideRangeEnd'] as const).map((field) => ({
              key: field,
              content: (
                <SelectRow
                  label={t(`profileSetup.${field}`)}
                  value={optionLabel(field)}
                  onPress={() => openOption(field)}
                />
              ),
            }))}
          />
        </View>

        <View style={styles.submit}>
          <PrimaryButton
            label={t('profileSetup.submit')}
            onPress={submit}
            disabled={completeSignup.isPending}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBar: {
    height: HEADER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  back: {
    position: 'absolute',
    left: BACK_LEFT,
    width: BACK_TOUCH,
    height: BACK_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: {
    marginTop: HEADER_TO_PHOTO,
  },
  photoError: {
    marginTop: 8,
    paddingHorizontal: SIDE,
    textAlign: 'center',
  },
  form: {
    marginTop: PHOTO_TO_FORM,
    paddingHorizontal: SIDE,
    gap: FIELD_GAP,
  },
  input: {
    height: INPUT_HEIGHT,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: fontFamily.medium,
  },
  readonly: {
    height: INPUT_HEIGHT,
    borderWidth: 1,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 10,
  },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginTop: SECTION_GAP,
  },
  cards: {
    marginTop: SECTION_GAP,
    paddingHorizontal: SIDE,
    gap: CARD_GAP,
  },
  submit: {
    marginTop: CARDS_TO_BUTTON,
    paddingHorizontal: SIDE,
  },
});
