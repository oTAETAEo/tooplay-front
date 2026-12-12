import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, PrimaryButton } from '@/shared/ui';

import { OptionCard } from './components/option-card';
import { optionCardText, optionSheetTitles, optionValues, type OptionField } from './options';

/**
 * 시안(docs/design/profile-*-sheet-mockup.png, 360 너비 기준) 수치.
 * 시트 높이는 내용에 맞춘다(fitToContents). 스크롤이 없어 iOS formSheet의 ScrollView 크기 문제가 생기지 않는다.
 */
/** 시트 위에서 제목 줄까지(손잡이 포함) */
const TITLE_TOP = 32;
/** 좌우 여백 */
const SIDE = 20;
/** 부제목과 첫 카드 사이 */
const SUBTITLE_TO_CARDS = 16;
/** 카드 사이 */
const CARD_GAP = 10;
/** 마지막 카드와 버튼 위 구분선 사이 */
const CARDS_TO_FOOTER = 20;
/** 구분선과 버튼 사이 */
const FOOTER_TOP = 12;
/**
 * 버튼 아래 여백. iOS는 내용 높이 시트(fitToContents) 아래에 안전 영역(홈 인디케이터)을 스스로 더하므로
 * 여기서는 시안의 버튼-시트 바닥 간격만 둔다. Android는 시트가 더하지 않아 안전 영역을 함께 비운다.
 */
const BUTTON_BOTTOM = 12;

type OptionSheetScreenProps = {
  option: OptionField;
  /** 프로필 화면의 지금 값 */
  value: string;
  /** "선택완료" 뒤에 돌아갈 화면(가입 또는 프로필 편집) */
  returnTo: '/profile-setup' | '/profile-edit';
};

/** 공개 범위, GPS 숨김 범위, 국가를 고르는 바텀시트. "선택완료"를 누르면 프로필 화면에 값을 넘기며 닫힌다 */
export function OptionSheetScreen({ option, value, returnTo }: OptionSheetScreenProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [selected, setSelected] = useState(value);
  const { title, subtitle } = optionSheetTitles(t, option);

  const done = () => {
    router.dismissTo({ pathname: returnTo, params: { field: option, value: selected } });
  };

  return (
    <View style={{ backgroundColor: colors.surface }}>
      <View style={styles.titles}>
        <AppText variant="m" style={styles.title} accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="xs" style={styles.subtitle}>
          {subtitle}
        </AppText>
      </View>

      <View style={styles.cards} accessibilityRole="radiogroup">
        {optionValues(option).map((optionValue) => {
          const { label, description } = optionCardText(t, option, optionValue);
          return (
            <OptionCard
              key={optionValue}
              label={label}
              description={description}
              selected={optionValue === selected}
              onPress={() => setSelected(optionValue)}
            />
          );
        })}
      </View>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: colors.border,
            paddingBottom: BUTTON_BOTTOM + (Platform.OS === 'ios' ? 0 : insets.bottom),
          },
        ]}
      >
        <PrimaryButton label={t('profileSetup.sheet.done')} onPress={done} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titles: {
    paddingTop: TITLE_TOP,
    alignItems: 'center',
  },
  title: {
    fontFamily: fontFamily.bold,
  },
  subtitle: {
    marginTop: 4,
  },
  cards: {
    marginTop: SUBTITLE_TO_CARDS,
    paddingHorizontal: SIDE,
    gap: CARD_GAP,
  },
  footer: {
    marginTop: CARDS_TO_FOOTER,
    paddingTop: FOOTER_TOP,
    paddingHorizontal: SIDE,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
