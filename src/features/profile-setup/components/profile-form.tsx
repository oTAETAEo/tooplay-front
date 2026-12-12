import type { ReactNode } from 'react';
import { Controller, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import { optionShortLabel, type OptionField } from '../options';
import {
  DEFAULT_PROFILE_FORM,
  NICKNAME_MAX_LENGTH,
  STATUS_MESSAGE_MAX_LENGTH,
  type ProfileFormInput,
} from '../schemas';
import type { ProfileFormErrorKey } from '../submit-error';
import { FormField } from './form-field';
import { GenderSelector } from './gender-selector';
import { ProfileAvatar } from './profile-avatar';
import { SelectRow } from './select-row';
import { SettingsCard } from './settings-card';

/**
 * 시안(docs/design/profile-setup-mockup.png, 360 너비 기준) 수치.
 * 이 화면은 좌우 여백이 Layout guide(16)보다 넓은 20이다(입력칸, 카드, 버튼 모두).
 * 시안의 본문 글자는 15pt인데 Type guide에 없는 크기라 S(14)로 쓴다(제목은 L, 안내 문구는 XS).
 */
const SIDE = 20;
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

type ProfileFormProps<T extends ProfileFormInput> = {
  control: Control<T>;
  /** 지금 보일 사진(새로 고른 것, 또는 서버 사진). 없으면 null */
  photoUri: string | null;
  /** 사진 아래 에러 문구(이미 번역됨) */
  photoError?: string;
  onPhotoPress: () => void;
  /** 읽기 전용 이메일 칸. 없으면 칸을 그리지 않는다. 연동완료 표시는 verified일 때만 */
  email: { address: string; verified: boolean } | null;
  /** 선택 시트를 여는 일은 화면이 정한다 */
  onOpenOption: (field: OptionField) => void;
  /** 카드 아래 버튼 자리 */
  footer: ReactNode;
};

/**
 * 가입과 프로필 편집이 함께 쓰는 프로필 폼 본문(사진부터 GPS 카드, footer까지).
 * 가입인지 편집인지, 어디로 제출하는지는 모른다. 화면이 control과 footer를 넘긴다.
 * Control<T>는 T에 대해 불변이라 제네릭으로 받고(편집 폼은 칸이 더 많다), 안에서는 이 폼이 아는
 * ProfileFormInput 칸만 쓰므로 한 곳에서 Control<ProfileFormInput>으로 좁혀 쓴다.
 */
export function ProfileForm<T extends ProfileFormInput>({
  control,
  photoUri,
  photoError,
  onPhotoPress,
  email,
  onOpenOption,
  footer,
}: ProfileFormProps<T>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors, radius, typography, scheme } = useTheme();
  const form = control as unknown as Control<ProfileFormInput>;
  const values = useWatch({ control: form });

  const errorText = (message?: string) =>
    message ? t(`profileSetup.errors.${message as ProfileFormErrorKey}`) : undefined;

  const optionLabel = (field: OptionField) =>
    optionShortLabel(t, field, String(values[field] ?? DEFAULT_PROFILE_FORM[field]));

  const inputStyle = [
    typography.s,
    styles.input,
    { color: colors.text, borderColor: colors.border, borderRadius: radius.md },
  ];

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, BUTTON_BOTTOM) }}
    >
      <View style={styles.photo}>
        <ProfileAvatar uri={photoUri} onPress={onPhotoPress} />
        {photoError && (
          <AppText
            variant="xs"
            testID="photo-error"
            accessibilityLiveRegion="polite"
            style={[styles.photoError, { color: colors.danger }]}
          >
            {photoError}
          </AppText>
        )}
      </View>

      <View style={styles.form}>
        <Controller
          control={form}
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
          control={form}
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

        {email && (
          <FormField
            label={t('profileSetup.email')}
            icon="mail"
            hint={email.verified ? t('profileSetup.emailHint') : undefined}
            accessory={
              email.verified ? (
                <View style={[styles.verified, { backgroundColor: colors.successSubtle }]}>
                  <Icon name="check" size={14} color={colors.success} />
                  <AppText variant="xs" style={{ color: colors.success }}>
                    {t('profileSetup.emailVerified')}
                  </AppText>
                </View>
              ) : undefined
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
                {email.address}
              </AppText>
            </View>
          </FormField>
        )}

        <FormField label={t('profileSetup.gender')}>
          <Controller
            control={form}
            name="gender"
            render={({ field }) => <GenderSelector value={field.value} onChange={field.onChange} />}
          />
        </FormField>

        <FormField label={t('profileSetup.country')} icon="language">
          <Pressable
            onPress={() => onOpenOption('country')}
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
                onPress={() => onOpenOption(field)}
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
                onPress={() => onOpenOption(field)}
              />
            ),
          }))}
        />
      </View>

      <View style={styles.footer}>{footer}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  footer: {
    marginTop: CARDS_TO_BUTTON,
    paddingHorizontal: SIDE,
  },
});
