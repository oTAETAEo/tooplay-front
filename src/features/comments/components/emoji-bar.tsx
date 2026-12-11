import { Pressable, StyleSheet, Text, View } from 'react-native';

import { layout, spacing } from '@/shared/theme';

/** 시안(인스타그램 댓글 시트)의 빠른 이모지, 순서 그대로 */
export const QUICK_EMOJIS = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'] as const;

/** 이모지는 글꼴(Pretendard)에 없어 시스템 이모지로 그린다. 크기만 정한다 */
const EMOJI_SIZE = 26;

/** 누르면 입력창에 이모지를 붙인다 */
export function EmojiBar({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <View style={styles.row}>
      {QUICK_EMOJIS.map((emoji) => (
        <Pressable
          key={emoji}
          accessibilityRole="button"
          accessibilityLabel={emoji}
          onPress={() => onPick(emoji)}
          hitSlop={4}
        >
          <Text style={styles.emoji}>{emoji}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenMargin,
    paddingVertical: spacing.sm,
  },
  emoji: { fontSize: EMOJI_SIZE },
});
