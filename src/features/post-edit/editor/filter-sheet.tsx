import { Canvas, ColorMatrix, Image, type SkImage } from '@shopify/react-native-skia';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { layout, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { buildColorMatrix } from './color-matrix';
import { FILTERS, type EditState } from './edit-state';
import { EditorSheet } from './editor-sheet';

/** 필터 썸네일 한 변(녹화 360×800 기준 약 74) */
const THUMB = 74;

type FilterSheetProps = {
  /** 지금 사진 작업본. 썸네일마다 필터를 입혀 그린다 */
  image: SkImage | null;
  state: EditState;
  onChange: (state: EditState) => void;
  onCancel: () => void;
  onDone: () => void;
};

/** 필터: 지금 사진에 각 필터를 입힌 썸네일 8개(이름 위, 그림 아래) */
export function FilterSheet({ image, state, onChange, onCancel, onDone }: FilterSheetProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  return (
    <EditorSheet title={t('postEdit.editor.tools.filter')} onCancel={onCancel} onDone={onDone}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {FILTERS.map((filter) => {
          const selected = state.filter === filter;
          return (
            <Pressable
              key={filter}
              onPress={() => onChange({ ...state, filter })}
              accessibilityRole="button"
              accessibilityLabel={t(`postEdit.editor.filters.${filter}`)}
              accessibilityState={{ selected }}
              style={styles.option}
            >
              <AppText
                variant="s"
                style={{ color: selected ? colors.mediaText : colors.mediaTextSecondary }}
              >
                {t(`postEdit.editor.filters.${filter}`)}
              </AppText>
              <View
                style={[
                  styles.thumb,
                  {
                    borderRadius: radius.sm,
                    borderColor: selected ? colors.mediaText : 'transparent',
                    backgroundColor: colors.mediaControl,
                  },
                ]}
              >
                {image && (
                  <Canvas style={styles.canvas}>
                    <Image image={image} x={0} y={0} width={THUMB} height={THUMB} fit="cover">
                      <ColorMatrix matrix={buildColorMatrix(state.adjust, filter)} />
                    </Image>
                  </Canvas>
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </EditorSheet>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingHorizontal: layout.screenMargin },
  option: { alignItems: 'center', gap: 8 },
  thumb: { width: THUMB + 4, height: THUMB + 4, borderWidth: 2, overflow: 'hidden' },
  canvas: { width: THUMB, height: THUMB },
});
