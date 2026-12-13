import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  withTiming,
  type EntryAnimationsValues,
  type ExitAnimationsValues,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import type { EditState } from './edit-state';

/** 올라오고 내려가는 시간(ms). 사진도 같은 시간·곡선으로 줄고 커진다(resize-motion.ts) */
export const SHEET_ENTER_MS = 260;
export const SHEET_EXIT_MS = 200;
/** 시트 손잡이(녹화 기준 약 36×4), 아래 줄 높이(약 56) */
const HANDLE_WIDTH = 36;
const HANDLE_HEIGHT = 4;
const BAR_HEIGHT = 56;
/** 편집 도구 시트(비율, 수정, 필터)가 받는 값. 취소는 시트를 연 뒤 바꾼 것을 되돌린다(부모가 한다) */
export type EditorToolSheetProps = {
  state: EditState;
  onChange: (state: EditState) => void;
  onCancel: () => void;
  onDone: () => void;
};

/** 시트와 사진이 같은 곡선으로 움직인다 */
export const SHEET_EASING = Easing.out(Easing.cubic);

/**
 * 제 높이만큼만 아래에서 올라온다. 기본 SlideInDown은 화면 높이만큼 아래에서 출발해서,
 * 처음 절반 넘게는 화면 밖에 있다가 끝에 한꺼번에 튀어 올라와 화면이 흔들려 보였다
 */
export function slideUpFromOwnHeight(values: EntryAnimationsValues) {
  'worklet';
  return {
    initialValues: { transform: [{ translateY: values.targetHeight }] },
    animations: {
      transform: [
        { translateY: withTiming(0, { duration: SHEET_ENTER_MS, easing: SHEET_EASING }) },
      ],
    },
  };
}

/** 제 높이만큼 아래로 내려가며 사라진다 */
export function slideDownByOwnHeight(values: ExitAnimationsValues) {
  'worklet';
  return {
    initialValues: { transform: [{ translateY: 0 }] },
    animations: {
      transform: [
        {
          translateY: withTiming(values.currentHeight, {
            duration: SHEET_EXIT_MS,
            easing: SHEET_EASING,
          }),
        },
      ],
    },
  };
}

type EditorSheetProps = {
  title: string;
  onCancel: () => void;
  onDone: () => void;
  children: ReactNode;
};

/**
 * 편집 도구 시트: 위 손잡이, 가운데 도구, 아래 "취소 | 이름 | 완료"(녹화 그대로).
 * 도구 줄 자리에서 바텀시트처럼 아래에서 올라오고, 닫으면 내려간다.
 */
export function EditorSheet({ title, onCancel, onDone, children }: EditorSheetProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={slideUpFromOwnHeight}
      exiting={slideDownByOwnHeight}
      style={[
        styles.sheet,
        {
          backgroundColor: colors.mediaSurface,
          borderTopLeftRadius: radius.md,
          borderTopRightRadius: radius.md,
        },
      ]}
    >
      <View
        style={[styles.handle, { borderRadius: radius.full, backgroundColor: colors.mediaBorder }]}
      />
      <View style={styles.body}>{children}</View>
      <View
        style={[styles.bar, { paddingBottom: insets.bottom, borderTopColor: colors.mediaBorder }]}
      >
        <Pressable onPress={onCancel} accessibilityRole="button" hitSlop={8} style={styles.side}>
          <AppText variant="m" style={{ color: colors.mediaText }}>
            {t('postEdit.editor.sheet.cancel')}
          </AppText>
        </Pressable>
        <AppText variant="m" accessibilityRole="header" style={{ color: colors.mediaText }}>
          {title}
        </AppText>
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          hitSlop={8}
          style={[styles.side, styles.right]}
        >
          <AppText variant="m" style={{ color: colors.mediaText }}>
            {t('postEdit.editor.sheet.done')}
          </AppText>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // 닫히며 내려갈 때 다시 올라오는 도구 줄보다 위에 그려, 도구 줄이 시트 뒤에서 드러나게 한다
  sheet: { paddingTop: 8, zIndex: 1 },
  handle: { alignSelf: 'center', width: HANDLE_WIDTH, height: HANDLE_HEIGHT },
  body: { paddingVertical: 20 },
  bar: {
    minHeight: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenMargin + 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  side: { minWidth: 64, height: BAR_HEIGHT, justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
});
