import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontFamily, layout, useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

export type EditorTool = 'text' | 'overlay' | 'filter' | 'adjust' | 'ratio';

/** 인스타그램 편집 화면의 도구 줄 순서와 아이콘 모양(오디오는 뺐다) */
const TOOLS: { tool: EditorTool; icon: IconName }[] = [
  { tool: 'text', icon: 'matchCase' },
  { tool: 'overlay', icon: 'filterNone' },
  { tool: 'filter', icon: 'join' },
  { tool: 'adjust', icon: 'tune' },
  { tool: 'ratio', icon: 'cropFree' },
];
/** 인스타그램 스크린샷(402pt 너비) 기준: 칸 높이 45, 모서리 10, 칸 사이 6, 아이콘 18 */
const TOOL_HEIGHT = 45;
const TOOL_RADIUS = 10;
const TOOL_GAP = 6;
const TOOL_ICON = 18;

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
  const { colors } = useTheme();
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
              { borderRadius: TOOL_RADIUS, backgroundColor: colors.mediaTool },
              off && styles.off,
            ]}
          >
            <Icon name={icon} size={TOOL_ICON} color={colors.mediaText} />
            <AppText variant="xxxs" style={[styles.label, { color: colors.mediaText }]}>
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
  label: { fontFamily: fontFamily.regular },
  off: { opacity: 0.35 },
});
