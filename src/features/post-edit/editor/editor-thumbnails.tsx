import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

import type { PickedMedia } from '../types';

/** 인스타그램 스크린샷(402pt 너비) 기준: 썸네일 약 30×40(지금 것은 흰 테두리 2), 칸 사이 9 */
const THUMB_WIDTH = 30;
const THUMB_HEIGHT = 40;
const GAP = 9;
const EDITED_DOT = 6;

type EditorThumbnailsProps = {
  items: PickedMedia[];
  current: number;
  /** 편집한 사진(작은 점) */
  edited: boolean[];
  /** 더 고를 수 있으면 + */
  canAdd: boolean;
  onSelect: (index: number) => void;
  onAdd: () => void;
  /** 결과 사진을 만드는 동안 막는다 */
  disabled?: boolean;
};

/** 편집 화면 아래 왼쪽: 고른 사진·영상(지금 것에 흰 테두리)과 + */
export function EditorThumbnails({
  items,
  current,
  edited,
  canAdd,
  onSelect,
  onAdd,
  disabled = false,
}: EditorThumbnailsProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {items.map((item, index) => (
        <Pressable
          key={item.uri}
          onPress={() => onSelect(index)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t('postEdit.media.item', {
            n: index + 1,
            type: t(item.type === 'VIDEO' ? 'postEdit.media.video' : 'postEdit.media.photo'),
          })}
          accessibilityState={{ selected: index === current, disabled }}
          accessibilityValue={edited[index] ? { text: t('postEdit.editor.edited') } : undefined}
          style={[
            styles.thumb,
            {
              borderRadius: radius.sm,
              borderColor: index === current ? colors.mediaText : 'transparent',
              backgroundColor: colors.mediaTool,
            },
          ]}
        >
          <Image
            source={{ uri: item.previewUri ?? item.uri }}
            contentFit="cover"
            style={[StyleSheet.absoluteFill, { borderRadius: radius.sm - 2 }]}
          />
          {edited[index] && (
            <View
              style={[styles.dot, { borderRadius: radius.full, backgroundColor: colors.mediaText }]}
            />
          )}
        </Pressable>
      ))}
      {canAdd && (
        <Pressable
          onPress={onAdd}
          disabled={disabled}
          accessibilityState={{ disabled }}
          accessibilityRole="button"
          accessibilityLabel={t('postEdit.editor.addMore')}
          style={[
            styles.thumb,
            styles.add,
            { borderRadius: radius.sm, backgroundColor: colors.mediaTool },
          ]}
        >
          <Icon name="add" size={20} color={colors.mediaText} />
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: GAP, alignItems: 'center' },
  thumb: { width: THUMB_WIDTH, height: THUMB_HEIGHT, borderWidth: 2, overflow: 'hidden' },
  add: { borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: 3, bottom: 3, width: EDITED_DOT, height: EDITED_DOT },
});
