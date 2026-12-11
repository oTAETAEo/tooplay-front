import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, useTheme } from '@/shared/theme';
import {
  AppText,
  EmptyView,
  ErrorView,
  LoadingView,
  PRIMARY_BUTTON_HEIGHT,
  PrimaryButton,
} from '@/shared/ui';

import { TermInfoBox } from './components/term-info-box';
import { TermBlocks } from './components/term-blocks';
import { useTerm } from './queries';
import { parseTermContent } from './term-content';
import { findTermItem } from './term-items';
import { isTermType, type TermType } from './types';

/**
 * 약관 보기 바텀시트(app/_layout에서 formSheet로 띄운다).
 * 값은 Figma 시안(360×800, docs/design/terms-sheet-*-mockup.png) 기준. 본문은 GET /api/v1/terms의 content다.
 * 시안의 왼쪽 위 뒤로 가기 화살표는 바텀시트라서 뺐다(아래로 끌거나 "확인"으로 닫는다).
 */

/** 글자 왼쪽 여백(시안 25) */
const PADDING_X = 25;
/** 시트 위쪽에서 제목까지 */
const TITLE_TOP = 56;
/** 오른쪽 위 그림: 시트 위쪽에서 24, 오른쪽에서 14 */
const IMAGE_TOP = 24;
const IMAGE_RIGHT = 14;
/** 소개 문구와 정보 상자 사이, 정보 상자와 본문 사이(첫 조항의 위 여백 24를 더해 시안 32) */
const INTRO_TO_BOX = 24;
const BOX_TO_BODY = 8;
/** "확인" 버튼 아래 여백(시안 22). 홈 인디케이터가 더 크면 그만큼 */
const BUTTON_BOTTOM = 22;
/** 본문 마지막 줄과 "확인" 버튼 영역 사이 */
const SCROLL_END_GAP = 24;

type TermSheetScreenProps = {
  /** 링크 파라미터 그대로. 약관 종류가 아니면(잘못된 링크) 아무것도 그리지 않는다 */
  type: string | undefined;
};

export function TermSheetScreen({ type }: TermSheetScreenProps) {
  if (!isTermType(type)) return null;
  return <TermSheet type={type} />;
}

function TermSheet({ type }: { type: TermType }) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, layout } = useTheme();
  const { data: term, isPending, isError, error, refetch } = useTerm(type);
  const parsed = useMemo(() => (term ? parseTermContent(term.content, term.title) : null), [term]);
  const item = findTermItem(type);
  /** 아래에 겹쳐 둔 "확인" 버튼 영역의 높이. 본문은 이만큼 아래를 비워야 끝까지 보인다 */
  const footerHeight =
    layout.gutter + PRIMARY_BUTTON_HEIGHT + Math.max(insets.bottom, BUTTON_BOTTOM);

  const body = (() => {
    if (isPending) return <LoadingView />;
    if (isError) return <ErrorView error={error} onRetry={() => refetch()} />;
    if (!term || !parsed || !item) return <EmptyView title={t('terms.notFound')} />;

    return (
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: footerHeight + SCROLL_END_GAP }]}
      >
        <Image
          source={item.sheetImage}
          style={[styles.image, item.sheetImageSize]}
          accessible={false}
        />
        <AppText variant="xl" accessibilityRole="header">
          {term.title}
        </AppText>
        <AppText variant="s" style={styles.intro}>
          <Text style={{ color: colors.accent }}>{t('common.brandName')}</Text>{' '}
          {t('terms.sheetIntro')}
        </AppText>
        <TermInfoBox
          title={term.title}
          effectiveDate={parsed.effectiveDate}
          style={styles.infoBox}
        />
        <TermBlocks blocks={parsed.blocks} />
      </ScrollView>
    );
  })();

  // iOS formSheet(react-native-screens 4.x)는 시트 안 ScrollView를 찾아 크기를 시트 전체로 덮어쓴다.
  // 아래에 버튼이 있는 구조는 지원하지 않아서 두 가지 문제가 생겼다(iOS 시뮬레이터에서 확인).
  // 1) 첫 자식을 따라 내려가다 ScrollView를 찾으면, 다시 열 때 본문이 하얗게 빈다
  //    → 빈 View를 첫 자식으로 두어 그 길로는 찾지 못하게 한다.
  // 2) 그래도 다시 열 때 ScrollView가 시트 전체 높이가 되어 본문 끝이 버튼 뒤로 숨는다
  //    → 본문은 처음부터 시트 전체를 채우고, 버튼은 그 위 아래쪽에 겹쳐 두고, 버튼 높이만큼 본문 아래를 비운다.
  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <View collapsable={false} />
      <View style={styles.body}>{body}</View>
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.surface,
            paddingHorizontal: layout.screenMargin,
            paddingTop: layout.gutter,
            paddingBottom: Math.max(insets.bottom, BUTTON_BOTTOM),
          },
        ]}
      >
        <PrimaryButton label={t('common.confirm')} onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  scroll: {
    paddingHorizontal: PADDING_X,
    paddingTop: TITLE_TOP,
  },
  image: {
    position: 'absolute',
    top: IMAGE_TOP,
    right: IMAGE_RIGHT,
  },
  intro: {
    fontFamily: fontFamily.medium,
    marginTop: 12,
  },
  infoBox: {
    marginTop: INTRO_TO_BOX,
    marginBottom: BOX_TO_BODY,
  },
});
