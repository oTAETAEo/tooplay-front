import type { TFunction } from 'i18next';

import {
  COUNTRIES,
  GPS_HIDE_SCOPES,
  SCOPES,
  type Country,
  type GpsHideScope,
  type Scope,
} from './types';

/** 바텀시트에서 고르는 항목. 폼 필드 이름과 같다 */
export const OPTION_FIELDS = [
  'profileScope',
  'activityScope',
  'gpsHideRangeStart',
  'gpsHideRangeEnd',
  'country',
] as const;
export type OptionField = (typeof OPTION_FIELDS)[number];

const VALUES: Record<OptionField, readonly string[]> = {
  profileScope: SCOPES,
  activityScope: SCOPES,
  gpsHideRangeStart: GPS_HIDE_SCOPES,
  gpsHideRangeEnd: GPS_HIDE_SCOPES,
  country: COUNTRIES,
};

export function isOptionField(value: unknown): value is OptionField {
  return typeof value === 'string' && (OPTION_FIELDS as readonly string[]).includes(value);
}

export function optionValues(field: OptionField) {
  return VALUES[field];
}

export function isOptionValue(field: OptionField, value: unknown): value is string {
  return typeof value === 'string' && VALUES[field].includes(value);
}

function isGpsField(field: OptionField) {
  return field === 'gpsHideRangeStart' || field === 'gpsHideRangeEnd';
}

/** 프로필 화면의 알약 버튼에 보이는 짧은 이름(전체 공개, 반경 500m, 한국) */
export function optionShortLabel(t: TFunction, field: OptionField, value: string) {
  if (field === 'country') return t(`profileSetup.countryOption.${value as Country}`);
  if (isGpsField(field)) return t(`profileSetup.gpsHideScope.${value as GpsHideScope}`);
  return t(`profileSetup.scope.${value as Scope}`);
}

/** 바텀시트의 제목, 부제목 */
export function optionSheetTitles(t: TFunction, field: OptionField) {
  if (field === 'country') {
    return {
      title: t('profileSetup.sheet.country.title'),
      subtitle: t('profileSetup.sheet.country.subtitle'),
    };
  }
  if (isGpsField(field)) {
    return {
      title: t('profileSetup.sheet.gpsHide.title'),
      subtitle: t('profileSetup.sheet.gpsHide.subtitle'),
    };
  }
  const scopeField = field as 'profileScope' | 'activityScope';
  return {
    title: t(`profileSetup.sheet.${scopeField}.title`),
    subtitle: t(`profileSetup.sheet.${scopeField}.subtitle`),
  };
}

/** 바텀시트 선택지 카드의 이름과 설명(설명이 없는 항목은 null) */
export function optionCardText(t: TFunction, field: OptionField, value: string) {
  if (field === 'country') {
    return { label: t(`profileSetup.countryOption.${value as Country}`), description: null };
  }
  if (isGpsField(field)) {
    return {
      label: t(`profileSetup.sheet.gpsHide.option.${value as GpsHideScope}`),
      description: null,
    };
  }
  const scopeField = field as 'profileScope' | 'activityScope';
  return {
    label: t(`profileSetup.scope.${value as Scope}`),
    description: t(`profileSetup.sheet.${scopeField}.description.${value as Scope}`),
  };
}
