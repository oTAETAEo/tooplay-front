import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import {
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { radius, useTheme } from '@/shared/theme';

import {
  bodyOpacity,
  GRABBER_HEIGHT,
  GRABBER_TOP_GAP,
  GRABBER_WIDTH,
  SHEET_HANDLE_HEIGHT,
  SHEET_INDEX,
  type SheetIndex,
} from '../media-sheet-layout';
import { DRAG_START } from './chart-pointer';

/**
 * 손가락이 위아래로 움직이기 전에 옆으로 이만큼 움직이면 시트 끌기를 포기한다. 그래프 값 보기(옆으로 끌기)가
 * 시작되는 거리와 같아서, 그래프를 끄는 동안 시트가 따라 움직이지 않는다
 */
const SHEET_FAIL_OFFSET_X: [number, number] = [-DRAG_START, DRAG_START];

/**
 * 위아래로 이만큼 움직이면 시트 끌기를 시작한다. gesture-handler는 Android에서 failOffsetX만 두고 시작 거리를
 * 두지 않으면, 곧게 위아래로 끌어도 손짓을 실패로 끝내 시트가 움직이지 않는다(iOS는 괜찮다)
 */
const SHEET_ACTIVE_OFFSET_Y: [number, number] = [-DRAG_START, DRAG_START];

/** 화면이 시트를 움직일 때 쓴다. 아래 상태에서 사진·지도를 위로 쓸면 raise()로 중간까지 올린다 */
export type DetailSheetHandle = { raise: () => void };

type DetailSheetProps = {
  ref?: Ref<DetailSheetHandle>;
  /** 시트 높이 [아래, 중간, 위](media-sheet-layout.ts의 sheetSnapPoints) */
  snapPoints: [number, number, number];
  /** gorhom이 시트 윗변의 화면 기준 y를 매 프레임 쓴다. 뒤의 사진·버튼이 읽는다 */
  sheetTop: SharedValue<number>;
  /** 아래 상태일 때 시트 윗변의 화면 기준 y. 여기에 가까워지면 본문을 감춰 손잡이만 보이게 한다 */
  peekTop: number;
  /** 시트가 다른 높이로 멈출 때 부른다 */
  onIndexChange: (index: SheetIndex) => void;
  /**
   * true면 본문 스크롤을 막는다(그래프를 끌어 값을 보는 동안). 시트 끌기 설정(enableContentPanningGesture)은
   * 바꾸지 않는다. 바꾸면 gorhom이 본문 손짓을 새로 만들며 본문을 다시 그려, 끄던 그래프가 손 뗌을 놓치고
   * 잠금이 풀리지 않는다. 시트는 SHEET_FAIL_OFFSET_X로 옆 손짓을 받지 않는다
   */
  locked: boolean;
  children: ReactNode;
};

/**
 * 글 상세의 기록 시트(docs/superpowers/specs/2026-12-13-post-detail-media-sheet-design.md).
 * 라우트로 띄우지 않고 화면 안에 둔다. 중간 높이로 열리고, 본문을 아래로 스크롤하면 시트가 먼저 위까지 올라가고,
 * 본문 맨 위에서 당기면 손잡이만 남기고 내려간다. 끌어서 닫히지는 않는다.
 */
export function DetailSheet({
  ref: handleRef,
  snapPoints,
  sheetTop,
  peekTop,
  onIndexChange,
  locked,
  children,
}: DetailSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ref = useRef<BottomSheet>(null);
  const [index, setIndex] = useState<SheetIndex>(SHEET_INDEX.mid);
  // 아래로 내리면 홈 표시줄 높이만큼 본문 첫머리가 손잡이 밑으로 보인다. 내려가는 동안 흐리게 감춘다
  const bodyStyle = useAnimatedStyle(() => ({ opacity: bodyOpacity(sheetTop.value, peekTop) }));

  useImperativeHandle(handleRef, () => ({
    raise: () => ref.current?.snapToIndex(SHEET_INDEX.mid),
  }));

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
      // 열 때 화면 아래에서 밀려 올라오지 않게 한다. 사진·지도가 시트 윗변을 따라가니 함께 움직여 버린다
      animateOnMount={false}
      snapPoints={snapPoints}
      animatedPosition={sheetTop}
      enableDynamicSizing={false}
      enablePanDownToClose={false}
      activeOffsetY={SHEET_ACTIVE_OFFSET_Y}
      failOffsetX={SHEET_FAIL_OFFSET_X}
      onChange={handleChange}
      handleComponent={renderHandle}
      // 떠 있는 면 색. 아래 상태에서 사진 뒤 바탕(background)과 구분된다(다크는 surface가 바탕과 같다)
      backgroundStyle={{ backgroundColor: colors.surfaceElevated, borderRadius: radius.lg }}
    >
      <BottomSheetScrollView
        testID="detail-scroll"
        scrollEnabled={!locked}
        contentContainerStyle={styles.content}
      >
        {/* 아래 상태에서는 흐리게 감춘 본문이 손잡이 밑(홈 표시줄 자리)에 남아 있다. 눌리지 않고 화면 읽기에서도 빠지게 한다 */}
        <Animated.View
          testID="detail-body"
          pointerEvents={peeking ? 'none' : 'auto'}
          accessibilityElementsHidden={peeking}
          importantForAccessibility={peeking ? 'no-hide-descendants' : 'auto'}
          style={[styles.body, bodyStyle]}
        >
          {children}
        </Animated.View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  handle: { height: SHEET_HANDLE_HEIGHT, alignItems: 'center', paddingTop: GRABBER_TOP_GAP },
  grabber: { width: GRABBER_WIDTH, height: GRABBER_HEIGHT, borderRadius: GRABBER_HEIGHT / 2 },
  content: { paddingBottom: 40 },
  // 덩어리 사이 기본 간격. 글 상세 화면의 본문과 같다
  body: { gap: 20 },
});
