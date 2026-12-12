import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

import { INITIAL_CROP, type AdjustKey, type EditState } from './edit-state';
import { EditorSheet } from './editor-sheet';
import { ValueSlider } from './value-slider';

type AdjustTool = 'straighten' | AdjustKey;

/** 녹화의 수정 도구 순서(조정, 조도, 밝기, 대비, 넘기면 더) */
const TOOLS: { tool: AdjustTool; icon: IconName }[] = [
  { tool: 'straighten', icon: 'straighten' },
  { tool: 'lux', icon: 'brightnessAuto' },
  { tool: 'brightness', icon: 'lightMode' },
  { tool: 'contrast', icon: 'contrast' },
  { tool: 'saturation', icon: 'invertColors' },
  { tool: 'warmth', icon: 'thermostat' },
];
/** 둥근 도구 원 지름(녹화 360×800 기준 약 72) */
const CIRCLE = 72;
/** 기울기 범위(도) */
const MAX_STRAIGHTEN = 45;

type SheetProps = {
  state: EditState;
  onChange: (state: EditState) => void;
  onCancel: () => void;
  onDone: () => void;
};

/**
 * 수정: 둥근 도구 줄 → 하나를 누르면 슬라이더. 도구 화면의 취소는 그 도구만 되돌리고 목록으로,
 * 목록의 취소는 시트를 연 뒤 바꾼 것을 모두 되돌린다(부모가 한다).
 */
export function AdjustSheet({ state, onChange, onCancel, onDone }: SheetProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const [active, setActive] = useState<{ tool: AdjustTool; start: EditState } | null>(null);

  if (active) {
    const { tool } = active;
    const label = t(`postEdit.editor.adjust.${tool}`);
    const value = tool === 'straighten' ? state.straighten : state.adjust[tool];
    const range =
      tool === 'straighten'
        ? { min: -MAX_STRAIGHTEN, max: MAX_STRAIGHTEN }
        : tool === 'lux'
          ? { min: 0, max: 100 }
          : { min: -100, max: 100 };
    const change = (next: number) =>
      onChange(
        tool === 'straighten'
          ? { ...state, straighten: next, crop: { ...state.crop, x: 0, y: 0 } }
          : { ...state, adjust: { ...state.adjust, [tool]: next } },
      );
    return (
      <EditorSheet
        title={label}
        onCancel={() => {
          onChange(active.start);
          setActive(null);
        }}
        onDone={() => setActive(null)}
      >
        <View style={styles.sliderRow}>
          <View style={styles.slider}>
            <ValueSlider label={label} value={value} {...range} onChange={change} />
          </View>
          {tool === 'straighten' && (
            <Pressable
              onPress={() =>
                onChange({
                  ...state,
                  rotate90: ((state.rotate90 + 3) % 4) as EditState['rotate90'],
                  crop: INITIAL_CROP,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={t('postEdit.editor.adjust.rotate')}
              hitSlop={8}
              style={[
                styles.rotate,
                { borderRadius: radius.full, backgroundColor: colors.mediaControl },
              ]}
            >
              <Icon name="rotate90" size={22} color={colors.mediaText} />
            </Pressable>
          )}
        </View>
      </EditorSheet>
    );
  }

  return (
    <EditorSheet title={t('postEdit.editor.tools.adjust')} onCancel={onCancel} onDone={onDone}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {TOOLS.map(({ tool, icon }) => {
          const value = tool === 'straighten' ? state.straighten : state.adjust[tool];
          const changed = value !== 0;
          return (
            <Pressable
              key={tool}
              onPress={() => setActive({ tool, start: state })}
              accessibilityRole="button"
              accessibilityLabel={t(`postEdit.editor.adjust.${tool}`)}
              style={styles.tool}
            >
              <AppText
                variant="s"
                style={{ color: changed ? colors.mediaText : colors.mediaTextSecondary }}
              >
                {t(`postEdit.editor.adjust.${tool}`)}
              </AppText>
              <View
                style={[
                  styles.circle,
                  {
                    borderRadius: radius.full,
                    borderColor: changed ? colors.mediaText : colors.mediaBorder,
                  },
                ]}
              >
                <Icon name={icon} size={30} color={colors.mediaText} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </EditorSheet>
  );
}

const styles = StyleSheet.create({
  row: { gap: 16, paddingHorizontal: layout.screenMargin },
  tool: { alignItems: 'center', gap: 8 },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderRow: { flexDirection: 'row', alignItems: 'flex-end', paddingRight: layout.screenMargin },
  slider: { flex: 1 },
  rotate: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
});
