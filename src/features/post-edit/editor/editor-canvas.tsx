import { Canvas, type SkImage } from '@shopify/react-native-skia';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/shared/theme';

import type { EditCrop, EditState } from './edit-state';
import { EditedPhoto, type EditorFonts, type EditorLook } from './edited-photo';
import { clampCrop, frameSize, type Size } from './geometry';
import { resizeLayoutTransition } from './resize-motion';
import type { StickerContent } from './sticker-text';

type EditorCanvasProps = {
  image: SkImage | null;
  state: EditState;
  /** 캔버스가 차지할 수 있는 영역 */
  box: Size;
  fonts: EditorFonts | null;
  look: EditorLook;
  hiddenLayerId?: string | null;
  sticker?: StickerContent | null;
  /** 지금 자르기에서 바꾼 값을 만드는 함수. 이동과 확대가 같이 와도 서로 덮지 않게 함수로 받는다 */
  onCropChange: (update: (crop: EditCrop) => EditCrop) => void;
  /** 틀 위에 겹칠 것(글자·스티커 손잡이, 휴지통). 틀 크기를 받는다 */
  children?: (frame: Size) => ReactNode;
};

/**
 * 편집 화면 가운데 캔버스: 비율 틀 안에 지금 사진을 그린다.
 * 한 손가락으로 끌어 옮기고 두 손가락으로 확대한다(틀이 비지 않게 막는다).
 */
export function EditorCanvas({
  image,
  state,
  box,
  fonts,
  look,
  hiddenLayerId,
  sticker,
  onCropChange,
  children,
}: EditorCanvasProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startScale = useSharedValue(1);
  const ready = image !== null && fonts !== null && box.width > 0;
  const imageSize = image ? { width: image.width(), height: image.height() } : null;
  const frameOrNull =
    imageSize && ready ? frameSize(state.ratio, imageSize, box, state.rotate90) : null;

  // 작업본 사진을 만드는 동안(1~2초) 빈 검은 화면만 보이지 않게 가운데에 도는 표시를 둔다
  if (!image || !fonts || !imageSize || !frameOrNull) {
    return (
      <View style={[styles.loading, { width: box.width, height: box.height }]}>
        <ActivityIndicator testID="editor-canvas-loading" color={colors.mediaText} />
      </View>
    );
  }
  const frame = frameOrNull;
  const clamp = (crop: EditCrop) =>
    clampCrop(crop, imageSize, frame, state.rotate90, state.straighten);

  // 손가락을 대는 동안만 JS에서 따라간다(사진 한 장이라 충분하다)
  const pan = Gesture.Pan()
    .runOnJS(true)
    .maxPointers(1)
    .onStart(() => {
      startX.value = state.crop.x;
      startY.value = state.crop.y;
    })
    .onUpdate((event) => {
      const x = startX.value + event.translationX / frame.width;
      const y = startY.value + event.translationY / frame.height;
      onCropChange((crop) => clamp({ ...crop, x, y }));
    });
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart(() => {
      startScale.value = state.crop.scale;
    })
    .onUpdate((event) => {
      const scale = startScale.value * event.scale;
      onCropChange((crop) => clamp({ ...crop, scale }));
    });

  return (
    <View style={[styles.box, { width: box.width, height: box.height }]}>
      <Animated.View
        layout={resizeLayoutTransition}
        style={{ width: frame.width, height: frame.height }}
      >
        <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
          <View
            accessible
            accessibilityLabel={t('postEdit.editor.canvas')}
            style={StyleSheet.absoluteFill}
          >
            <Canvas style={StyleSheet.absoluteFill}>
              <EditedPhoto
                image={image}
                state={state}
                frame={frame}
                fonts={fonts}
                look={look}
                hiddenLayerId={hiddenLayerId}
                sticker={sticker}
              />
            </Canvas>
          </View>
        </GestureDetector>
        {/* 글자·스티커 손잡이는 사진 제스처 밖에 두어 서로 다투지 않게 한다 */}
        {children?.(frame)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  loading: { alignItems: 'center', justifyContent: 'center' },
});
