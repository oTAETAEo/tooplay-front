import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, layout, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { TEXT_COLORS, type TextColor } from './edit-state';
import type { EditorLook } from './edited-photo';

/** 색 고르기 동그라미 지름, 글자 입력 크기(캔버스 글자와 비슷하게) */
const SWATCH = 28;
const INPUT_FONT_SIZE = 28;

type TextInputOverlayProps = {
  initial?: { text: string; color: TextColor };
  look: EditorLook;
  onDone: (text: string, color: TextColor) => void;
};

/** 텍스트 도구: 어두운 막 위 가운데 입력창과 키보드, 위에 색 고르기와 완료 */
export function TextInputOverlay({ initial, look, onDone }: TextInputOverlayProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(initial?.text ?? '');
  const [color, setColor] = useState<TextColor>(initial?.color ?? 'white');

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.mediaScrim, paddingTop: insets.top },
      ]}
    >
      <View style={styles.top}>
        <View style={styles.swatches}>
          {TEXT_COLORS.map((option) => (
            <Pressable
              key={option}
              onPress={() => setColor(option)}
              accessibilityRole="button"
              accessibilityLabel={t(`postEdit.editor.text.colors.${option}`)}
              accessibilityState={{ selected: color === option }}
              hitSlop={6}
              style={[
                styles.swatch,
                {
                  borderRadius: radius.full,
                  backgroundColor: look.textColors[option],
                  borderColor: colors.mediaText,
                  borderWidth: color === option ? 3 : 1,
                },
              ]}
            />
          ))}
        </View>
        <Pressable
          onPress={() => onDone(text.trim(), color)}
          accessibilityRole="button"
          hitSlop={8}
        >
          <AppText variant="l" style={{ color: colors.mediaText }}>
            {t('postEdit.editor.text.done')}
          </AppText>
        </Pressable>
      </View>
      <View style={styles.center}>
        {/* iOS(RN 0.88)는 떠 있는 입력창의 글자색 바꾸기를 그리지 않아, 색이 바뀌면 새로 그린다.
            글자는 value로 들고 있고 autoFocus로 키보드를 다시 잡는다 */}
        <TextInput
          key={color}
          value={text}
          onChangeText={setText}
          autoFocus
          multiline
          placeholder={t('postEdit.editor.text.placeholder')}
          placeholderTextColor={colors.mediaTextSecondary}
          style={[styles.input, { color: look.textColors[color] }]}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenMargin,
    paddingVertical: 12,
  },
  swatches: { flexDirection: 'row', gap: 10 },
  swatch: { width: SWATCH, height: SWATCH },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: layout.screenMargin },
  input: { fontFamily: fontFamily.bold, fontSize: INPUT_FONT_SIZE, textAlign: 'center' },
});
