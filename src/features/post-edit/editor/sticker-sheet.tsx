import { Canvas, Group } from '@shopify/react-native-skia';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { layout, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import type { StickerStyle } from './edit-state';
import type { EditorFonts, EditorLook } from './edited-photo';
import { EditorSheet } from './editor-sheet';
import type { StickerContent } from './sticker-text';
import { WorkoutSticker, stickerBaseSize } from './workout-sticker';

/** 미리보기 칸 크기와 그 안 스티커 크기 기준(틀 너비로 치면 이 값) */
const PREVIEW_WIDTH = 120;
const PREVIEW_HEIGHT = 96;
const PREVIEW_FRAME = 180;

type StickerSheetProps = {
  styles: StickerStyle[];
  content: StickerContent;
  fonts: EditorFonts | null;
  look: EditorLook;
  onPick: (style: StickerStyle) => void;
  onCancel: () => void;
  onDone: () => void;
};

/** 오버레이: 이 글의 운동 기록으로 그린 스티커들. 누르면 사진 가운데에 놓는다 */
export function StickerSheet({
  styles: options,
  content,
  fonts,
  look,
  onPick,
  onCancel,
  onDone,
}: StickerSheetProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  return (
    <EditorSheet title={t('postEdit.editor.overlay.title')} onCancel={onCancel} onDone={onDone}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {options.map((style) => {
          const base = stickerBaseSize(style, PREVIEW_FRAME);
          const fit = Math.min(
            1,
            (PREVIEW_WIDTH - 12) / base.width,
            (PREVIEW_HEIGHT - 12) / base.height,
          );
          return (
            <Pressable
              key={style}
              onPress={() => onPick(style)}
              accessibilityRole="button"
              accessibilityLabel={t(`postEdit.editor.overlay.${style}`)}
              style={styles.option}
            >
              <View
                style={[
                  styles.preview,
                  { borderRadius: radius.md, backgroundColor: colors.mediaControl },
                ]}
              >
                {fonts && (
                  <Canvas style={styles.canvas}>
                    <Group
                      transform={[
                        { translateX: PREVIEW_WIDTH / 2 },
                        { translateY: PREVIEW_HEIGHT / 2 },
                        { scale: fit },
                      ]}
                    >
                      <WorkoutSticker
                        style={style}
                        content={content}
                        frameWidth={PREVIEW_FRAME}
                        fonts={fonts}
                        look={look}
                      />
                    </Group>
                  </Canvas>
                )}
              </View>
              <AppText variant="s" style={{ color: colors.mediaTextSecondary }}>
                {t(`postEdit.editor.overlay.${style}`)}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </EditorSheet>
  );
}

const styles = StyleSheet.create({
  row: { gap: 12, paddingHorizontal: layout.screenMargin },
  option: { alignItems: 'center', gap: 8 },
  preview: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT, overflow: 'hidden' },
  canvas: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT },
});
