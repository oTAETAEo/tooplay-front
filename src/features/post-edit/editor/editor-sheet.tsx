import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/** 올라오고 내려가는 시간(ms). 캔버스도 같은 시간에 줄고 커진다(resize-motion.ts) */
export const SHEET_ENTER_MS = 260;
export const SHEET_EXIT_MS = 200;
/** 시트 손잡이(녹화 기준 약 36×4), 아래 줄 높이(약 56) */
const HANDLE_WIDTH = 36;
const HANDLE_HEIGHT = 4;
const BAR_HEIGHT = 56;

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
      entering={SlideInDown.duration(SHEET_ENTER_MS)}
      exiting={SlideOutDown.duration(SHEET_EXIT_MS)}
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
  sheet: { paddingTop: 8 },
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
