import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { iconShadow, Icon } from '@/shared/ui';
import { layout, useTheme } from '@/shared/theme';

import { MAX_POST_MEDIA } from '../media-file';
import type { EditMediaItem } from '../types';

/** 칸 사이 간격 */
const GAP = 8;
/** 4칸과 더하기 칸이 한 줄에 들어가게 칸 크기를 나눈다(인스타그램 편집 화면 아래 썸네일 줄처럼) */
const SLOTS = MAX_POST_MEDIA + 1;
/** 길게 누르면 끌기 시작(ms). 그 전에 손을 떼면 아무 일도 없다 */
const LONG_PRESS_MS = 250;
/** 끄는 칸을 살짝 키워 들어 올린 느낌을 준다 */
const LIFT_SCALE = 1.08;
const REMOVE_TOUCH = 28;
const REMOVE_ICON = 16;
const VIDEO_ICON = 24;

type MediaStripProps = {
  items: EditMediaItem[];
  onAdd: () => void;
  onRemove: (key: string) => void;
  onMove: (from: number, to: number) => void;
};

/**
 * 글의 사진·영상 줄. 칸을 길게 눌러 옆으로 끌면 놓은 자리로 순서가 바뀌고, 오른쪽 위 X로 뺀다.
 * 스크린 리더는 칸의 "앞으로/뒤로 옮기기" 동작으로 순서를 바꾼다. 4개가 차면 더하기 칸을 숨긴다.
 */
export function MediaStrip({ items, onAdd, onRemove, onMove }: MediaStripProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const { width } = useWindowDimensions();
  const size =
    (Math.min(width, layout.maxWidth) - layout.screenMargin * 2 - GAP * (SLOTS - 1)) / SLOTS;

  return (
    <View style={styles.row}>
      {items.map((item, index) => (
        <MediaTile
          key={item.key}
          item={item}
          index={index}
          count={items.length}
          size={size}
          onRemove={onRemove}
          onMove={onMove}
        />
      ))}
      {items.length < MAX_POST_MEDIA && (
        <Pressable
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel={t('postEdit.media.add')}
          style={[
            styles.add,
            {
              width: size,
              height: size,
              borderRadius: radius.md,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <Icon name="add" color={colors.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

type MediaTileProps = {
  item: EditMediaItem;
  index: number;
  count: number;
  size: number;
  onRemove: (key: string) => void;
  onMove: (from: number, to: number) => void;
};

function MediaTile({ item, index, count, size, onRemove, onMove }: MediaTileProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const [dragging, setDragging] = useState(false);
  const translateX = useSharedValue(0);
  const scale = useSharedValue(1);
  const step = size + GAP;

  const previewUri =
    item.kind === 'existing'
      ? item.previewUri
      : (item.previewUri ?? (item.type === 'PHOTO' ? item.uri : null));
  const label = t('postEdit.media.item', {
    n: index + 1,
    type: t(item.type === 'VIDEO' ? 'postEdit.media.video' : 'postEdit.media.photo'),
  });

  // 칸이 몇 개 안 되어 JS에서 따라가도 충분하다(runOnJS). 놓은 자리는 끈 거리를 칸 간격으로 반올림해 정한다
  const drag = Gesture.Pan()
    .runOnJS(true)
    .activateAfterLongPress(LONG_PRESS_MS)
    .onStart(() => {
      scale.value = LIFT_SCALE;
      setDragging(true);
    })
    .onUpdate((event) => {
      translateX.value = Math.max(
        -index * step,
        Math.min((count - 1 - index) * step, event.translationX),
      );
    })
    .onEnd((event) => {
      const to = Math.max(0, Math.min(count - 1, index + Math.round(event.translationX / step)));
      if (to !== index) onMove(index, to);
    })
    .onFinalize(() => {
      translateX.value = 0;
      scale.value = 1;
      setDragging(false);
    });

  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { scale: scale.value }],
  }));

  const actions = [
    ...(index > 0 ? [{ name: 'moveBefore', label: t('postEdit.media.moveBefore') }] : []),
    ...(index < count - 1 ? [{ name: 'moveAfter', label: t('postEdit.media.moveAfter') }] : []),
  ];
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'moveBefore') onMove(index, index - 1);
    if (event.nativeEvent.actionName === 'moveAfter') onMove(index, index + 1);
  };

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        testID={`media-tile-${item.key}`}
        accessible
        accessibilityLabel={label}
        accessibilityActions={actions}
        onAccessibilityAction={onAccessibilityAction}
        style={[
          dragStyle,
          styles.tile,
          {
            width: size,
            height: size,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceSubtle,
          },
          dragging && [styles.lifted, iconShadow(colors.shadow)],
        ]}
      >
        {previewUri && (
          <Image
            source={{ uri: previewUri }}
            style={[StyleSheet.absoluteFill, { borderRadius: radius.md }]}
            contentFit="cover"
          />
        )}
        {/* 바탕과 비슷한 어두운 사진도 칸 경계가 보이게 가는 테두리를 겹친다 */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.outline,
            { borderRadius: radius.md, borderColor: colors.border },
          ]}
        />
        {item.type === 'VIDEO' && (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Icon
              name="playCircle"
              size={VIDEO_ICON}
              color={previewUri ? colors.mediaText : colors.textSecondary}
            />
          </View>
        )}
        <Pressable
          onPress={() => onRemove(item.key)}
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${t('postEdit.media.remove')}`}
          hitSlop={4}
          style={styles.remove}
        >
          <View style={[styles.removeCircle, { backgroundColor: colors.mediaScrim }]}>
            <Icon name="close" size={REMOVE_ICON} color={colors.mediaText} />
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP },
  tile: { overflow: 'visible' },
  lifted: { zIndex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  outline: { borderWidth: StyleSheet.hairlineWidth },
  add: { borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  remove: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: REMOVE_TOUCH,
    height: REMOVE_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
