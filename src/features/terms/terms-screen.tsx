import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { getErrorMessage } from '@/shared/i18n';
import { AppText, PrimaryButton, useToast } from '@/shared/ui';

import { TermRow } from './components/term-row';
import { useAgreeTerms } from './queries';
import { TERM_ITEMS } from './term-items';
import type { TermsSignup } from './types';

/**
 * 약관 동의 화면(신규 회원이 소셜 로그인을 마친 뒤). 값은 Figma 시안(360×800, docs/design/terms-mockup.png) 기준.
 * 시안과 다른 점: "모두 동의하기" 줄을 빼고 버튼 하나("모두 동의하고 시작하기")로 모두 동의한다.
 * 그래서 항목 아이콘의 체크 배지도 뺐다.
 */

const LOGO = require('@/assets/images/terms/terms-logo.png');
/** 로고 그림 크기. 그림 안에 여백이 있어서 글자 부분은 왼쪽 30, 폭 226에 보인다 */
const LOGO_SIZE = { width: 247, height: 56 };
const LOGO_LEFT = 20;
/** 로고 그림 위쪽: 시안 132 / 800 */
const LOGO_TOP_RATIO = 132 / 800;

const ILLUSTRATION = require('@/assets/images/terms/terms-illustration.png');
const ILLUSTRATION_SIZE = 289;
/** 그림 위쪽: 시안 101 / 800. 해 모양이 그림 오른쪽 끝에서 잘려 있어서 화면 오른쪽 끝에 붙인다 */
const ILLUSTRATION_TOP_RATIO = 101 / 800;

/** 제목 글자 왼쪽 */
const TEXT_LEFT = 32;
/** 제목 줄 위쪽: 시안 222 / 800 */
const TITLE_TOP_RATIO = 222 / 800;

/** 버튼 아래쪽은 화면 바닥에서 71 위 */
const BOTTOM = 71;
/** 카드와 버튼 사이 */
const CARD_TO_BUTTON = 19;
/** "서비스 동의 항목" 제목과 카드 사이 */
const SECTION_TO_CARD = 12;

type TermsScreenProps = {
  /** 소셜 로그인한 신규 회원의 가입 정보. 없으면 동의를 보낼 수 없다 */
  signup: TermsSignup | null;
};

export function TermsScreen({ signup }: TermsScreenProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { height } = useWindowDimensions();
  const { colors, layout, radius } = useTheme();

  const toast = useToast();
  const agree = useAgreeTerms();

  // 화면의 약관(모두 필수)에 한 번에 동의한다. 저장된 뒤에 프로필 등록으로 간다
  const handleAgreeAndStart = () => {
    if (!signup) {
      toast.show(t('terms.noSignupSession'));
      return;
    }
    agree.mutate(
      {
        userId: signup.userId,
        signupTempToken: signup.signupTempToken,
        agreements: TERM_ITEMS.map(({ type }) => ({ type, agreed: true })),
      },
      {
        onSuccess: () => router.push('/profile-setup'),
        onError: (error) => toast.show(getErrorMessage(error)),
      },
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <StatusBar style="dark" />
      <Image
        source={ILLUSTRATION}
        style={[styles.illustration, { top: height * ILLUSTRATION_TOP_RATIO }]}
        accessible={false}
      />
      <Image
        source={LOGO}
        style={[styles.logo, { top: height * LOGO_TOP_RATIO }]}
        accessibilityLabel={t('common.brandName')}
      />
      <View style={[styles.header, { top: height * TITLE_TOP_RATIO }]}>
        <AppText variant="xl" accessibilityRole="header">
          {t('terms.title')}
        </AppText>
        <AppText variant="xs" tone="secondary" style={styles.subtitle}>
          {t('terms.subtitle')}
        </AppText>
      </View>

      <View style={[styles.bottom, { left: layout.screenMargin, right: layout.screenMargin }]}>
        <AppText variant="m" style={styles.sectionTitle}>
          <Text style={{ color: colors.accent }}>{t('common.brandName')}</Text>{' '}
          {t('terms.sectionTitle')}
        </AppText>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.lg,
              shadowColor: colors.shadow,
            },
          ]}
        >
          {TERM_ITEMS.map((item, index) => (
            <Fragment key={item.type}>
              {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
              <TermRow
                title={t(`terms.${item.textKey}.title`)}
                description={t(`terms.${item.textKey}.description`)}
                icon={item.icon}
                iconSize={item.iconSize}
                onView={() => router.push(`/terms/${item.type}`)}
              />
            </Fragment>
          ))}
        </View>
        <View style={styles.button}>
          <PrimaryButton
            label={t('terms.agreeAndStart')}
            onPress={handleAgreeAndStart}
            disabled={agree.isPending}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  illustration: {
    position: 'absolute',
    right: 0,
    width: ILLUSTRATION_SIZE,
    height: ILLUSTRATION_SIZE,
  },
  logo: {
    position: 'absolute',
    left: LOGO_LEFT,
    width: LOGO_SIZE.width,
    height: LOGO_SIZE.height,
  },
  header: {
    position: 'absolute',
    left: TEXT_LEFT,
    right: TEXT_LEFT,
  },
  subtitle: {
    marginTop: 8,
  },
  bottom: {
    position: 'absolute',
    bottom: BOTTOM,
  },
  sectionTitle: {
    fontFamily: fontFamily.bold,
    textAlign: 'center',
    marginBottom: SECTION_TO_CARD,
  },
  card: {
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  /** 구분선은 카드 좌우에서 23씩 들어간다 */
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 23,
  },
  button: {
    marginTop: CARD_TO_BUTTON,
  },
});
