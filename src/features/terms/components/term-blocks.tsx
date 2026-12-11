import { StyleSheet, Text, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import type { TermBlock } from '../term-content';

/**
 * 약관 본문. 조항 제목은 "제 1조"(검정) + 제목(주황), 소제목은 굵게, 문단은 작은 글씨다(시안 기준).
 * 긴 법률 문장을 읽기 쉽게 문단만 줄 높이를 시안 비율(글자 크기의 1.45배)로 둔다.
 */
const PARAGRAPH_LINE_HEIGHT = 18;
/** 조항 사이 */
const ARTICLE_GAP = 24;

export function TermBlocks({ blocks }: { blocks: TermBlock[] }) {
  const { colors } = useTheme();

  return (
    <View>
      {blocks.map((block, index) => {
        const key = `${index}-${block.kind}`;
        switch (block.kind) {
          case 'article':
            return (
              <AppText key={key} variant="s" accessibilityRole="header" style={styles.article}>
                {block.label} <Text style={{ color: colors.accent }}>{block.title}</Text>
              </AppText>
            );
          case 'subheading':
            return (
              <AppText key={key} variant="s" style={styles.subheading}>
                {block.text}
              </AppText>
            );
          case 'paragraph':
            return (
              <AppText key={key} variant="xs" style={styles.paragraph}>
                {block.text}
              </AppText>
            );
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  article: {
    fontFamily: fontFamily.semiBold,
    marginTop: ARTICLE_GAP,
  },
  subheading: {
    fontFamily: fontFamily.semiBold,
    marginTop: 16,
  },
  paragraph: {
    lineHeight: PARAGRAPH_LINE_HEIGHT,
    marginTop: 6,
  },
});
