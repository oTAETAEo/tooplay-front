import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SharedValue } from 'react-native-reanimated';

import { radius, useTheme } from '@/shared/theme';

import {
  GRABBER_HEIGHT,
  GRABBER_TOP_GAP,
  GRABBER_WIDTH,
  SHEET_HANDLE_HEIGHT,
  SHEET_INDEX,
  type SheetIndex,
} from '../media-sheet-layout';

type DetailSheetProps = {
  /** 시트 높이 [아래, 중간, 위](media-sheet-layout.ts의 sheetSnapPoints) */
  snapPoints: [number, number, number];
  /** gorhom이 시트 윗변의 화면 기준 y를 매 프레임 쓴다. 뒤의 사진·버튼이 읽는다 */
  sheetTop: SharedValue<number>;
  /** 시트가 다른 높이로 멈출 때 부른다 */
  onIndexChange: (index: SheetIndex) => void;
  /** true면 시트 끌기와 본문 스크롤을 막는다(그래프를 끌어 값을 보는 동안) */
  locked: boolean;
  children: ReactNode;
};

/**
 * 글 상세의 기록 시트(docs/superpowers/specs/2026-12-13-post-detail-media-sheet-design.md).
 * 라우트로 띄우지 않고 화면 안에 둔다. 중간 높이로 열리고, 본문을 아래로 스크롤하면 시트가 먼저 위까지 올라가고,
 * 본문 맨 위에서 당기면 손잡이만 남기고 내려간다. 끌어서 닫히지는 않는다.
 */
export function DetailSheet({
  snapPoints,
  sheetTop,
  onIndexChange,
  locked,
  children,
}: DetailSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ref = useRef<BottomSheet>(null);
  const [index, setIndex] = useState<SheetIndex>(SHEET_INDEX.mid);

  const handleChange = useCallback(
    (next: number) => {
      const settled = next as SheetIndex;
      setIndex(settled);
      onIndexChange(settled);
    },
    [onIndexChange],
  );

  // 아래로 내려 손잡이만 보일 때는 손잡이를 눌러도 중간으로 올라온다
  const peeking = index === SHEET_INDEX.peek;
  const renderHandle = useCallback(() => {
    const grabber = <View style={[styles.grabber, { backgroundColor: colors.textDisabled }]} />;
    return peeking ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('postDetail.showRecords')}
        onPress={() => ref.current?.snapToIndex(SHEET_INDEX.mid)}
        style={styles.handle}
      >
        {grabber}
      </Pressable>
    ) : (
      <View style={styles.handle}>{grabber}</View>
    );
  }, [colors, peeking, t]);

  return (
    <BottomSheet
      ref={ref}
      index={SHEET_INDEX.mid}
      snapPoints={snapPoints}
      animatedPosition={sheetTop}
      enableDynamicSizing={false}
      enablePanDownToClose={false}
      enableContentPanningGesture={!locked}
      onChange={handleChange}
      handleComponent={renderHandle}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: radius.lg }}
    >
      <BottomSheetScrollView
        testID="detail-scroll"
        scrollEnabled={!locked}
        contentContainerStyle={styles.content}
      >
        {children}
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  handle: { height: SHEET_HANDLE_HEIGHT, alignItems: 'center', paddingTop: GRABBER_TOP_GAP },
  grabber: { width: GRABBER_WIDTH, height: GRABBER_HEIGHT, borderRadius: GRABBER_HEIGHT / 2 },
  // 덩어리 사이 기본 간격. 글 상세 화면의 본문과 같다
  content: { paddingBottom: 40, gap: 20 },
});
