import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

export type EditorTool = 'text' | 'overlay' | 'filter' | 'adjust' | 'ratio';

/** 녹화의 도구 줄 순서(오디오는 뺐다) */
const TOOLS: { tool: EditorTool; icon: IconName }[] = [
  { tool: 'text', icon: 'textFields' },
  { tool: 'overlay', icon: 'layers' },
  { tool: 'filter', icon: 'filterVintage' },
  { tool: 'adjust', icon: 'tune' },
  { tool: 'ratio', icon: 'crop' },
];
/** 칸 높이(녹화 360×800 기준 약 48), 칸 사이 8 */
const TOOL_HEIGHT = 48;
const TOOL_GAP = 8;

type EditorToolbarProps = {
  /** 영상이면 모든 도구를 끈다 */
  disabled: boolean;
  /** 운동 기록을 받지 못했으면 오버레이를 끈다 */
  overlayDisabled: boolean;
  onPress: (tool: EditorTool) => void;
};

/** 편집 화면 도구 줄: 둥근 사각 칸 5개(아이콘 위, 이름 아래) */
export function EditorToolbar({ disabled, overlayDisabled, onPress }: EditorToolbarProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  return (
    <View style={styles.row}>
      {TOOLS.map(({ tool, icon }) => {
        const off = disabled || (tool === 'overlay' && overlayDisabled);
        return (
          <Pressable
            key={tool}
            onPress={() => onPress(tool)}
            disabled={off}
            accessibilityRole="button"
            accessibilityLabel={t(`postEdit.editor.tools.${tool}`)}
            accessibilityState={{ disabled: off }}
            style={[
              styles.tool,
              { borderRadius: radius.md, backgroundColor: colors.mediaControl },
              off && styles.off,
            ]}
          >
            <Icon name={icon} size={20} color={colors.mediaText} />
            <AppText variant="xs" style={{ color: colors.mediaText }}>
              {t(`postEdit.editor.tools.${tool}`)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: TOOL_GAP, paddingHorizontal: layout.screenMargin },
  tool: { flex: 1, height: TOOL_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 2 },
  off: { opacity: 0.35 },
});
