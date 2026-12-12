import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { layout, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { ASPECT_RATIOS, INITIAL_CROP, type AspectRatio, type EditState } from './edit-state';
import { EditorSheet } from './editor-sheet';

/** 비율 모양 칸 긴 변(녹화의 둥근 도구 원과 비슷한 크기) */
const SHAPE = 40;
const SHAPES: Record<AspectRatio, { width: number; height: number }> = {
  original: { width: SHAPE * 0.75, height: SHAPE },
  '1:1': { width: SHAPE, height: SHAPE },
  '4:5': { width: SHAPE * 0.8, height: SHAPE },
  '16:9': { width: SHAPE, height: SHAPE * (9 / 16) },
};

/** i18next는 키의 ':'를 네임스페이스로 읽으므로 비율 이름 키를 따로 둔다 */
const RATIO_KEYS = {
  original: 'original',
  '1:1': 'square',
  '4:5': 'portrait',
  '16:9': 'wide',
} as const satisfies Record<AspectRatio, string>;

type SheetProps = {
  state: EditState;
  onChange: (state: EditState) => void;
  onCancel: () => void;
  onDone: () => void;
};

/** 비율: 원본, 1:1, 4:5, 16:9. 고르면 틀이 바뀌고 사진을 새 틀에 꽉 채운다 */
export function RatioSheet({ state, onChange, onCancel, onDone }: SheetProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  return (
    <EditorSheet title={t('postEdit.editor.tools.ratio')} onCancel={onCancel} onDone={onDone}>
      <View style={styles.row}>
        {ASPECT_RATIOS.map((ratio) => {
          const selected = state.ratio === ratio;
          const color = selected ? colors.mediaText : colors.mediaTextSecondary;
          return (
            <Pressable
              key={ratio}
              onPress={() => onChange({ ...state, ratio, crop: INITIAL_CROP })}
              accessibilityRole="button"
              accessibilityLabel={t(`postEdit.editor.ratios.${RATIO_KEYS[ratio]}`)}
              accessibilityState={{ selected }}
              style={styles.option}
            >
              <View style={styles.shapeBox}>
                <View
                  style={[
                    SHAPES[ratio],
                    { borderWidth: 2, borderColor: color, borderRadius: radius.sm },
                  ]}
                />
              </View>
              <AppText variant="s" style={{ color }}>
                {t(`postEdit.editor.ratios.${RATIO_KEYS[ratio]}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </EditorSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: layout.screenMargin,
  },
  option: { alignItems: 'center', gap: 8, minWidth: 64 },
  shapeBox: { width: SHAPE, height: SHAPE, alignItems: 'center', justifyContent: 'center' },
});
