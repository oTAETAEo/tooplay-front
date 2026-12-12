import { useTranslation } from 'react-i18next';
import { View, type AccessibilityActionEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';

import type { EditLayer, LayerTransform } from './edit-state';
import type { Size } from './geometry';

/** 손가락으로 잡기 쉬운 최소 크기 */
const MIN_TOUCH = 44;
/** 글자·스티커 배율 범위 */
const MIN_SCALE = 0.3;
const MAX_SCALE = 5;
/** 틀 아래 가운데 휴지통 영역(가운데에서 이 거리 안에 놓으면 지운다) */
export const TRASH_ZONE = 48;

type LayerHandleProps = {
  layer: EditLayer;
  frame: Size;
  /** 레이어의 기본 크기(틀 픽셀, 배율 1). 손잡이 영역을 맞춘다 */
  baseSize: Size;
  label: string;
  onChange: (transform: LayerTransform) => void;
  onRemove: () => void;
  /** 글자만: 눌러서 고치기 */
  onEdit?: () => void;
  onDragChange: (dragging: boolean) => void;
};

/** 틀 아래 가운데 휴지통 위인지(레이어 가운데 위치, 틀 픽셀) */
export function isOverTrash(x: number, y: number, frame: Size): boolean {
  return y > frame.height - TRASH_ZONE * 1.5 && Math.abs(x - frame.width / 2) < TRASH_ZONE;
}

/**
 * 캔버스 위 글자·스티커 하나를 잡는 투명한 손잡이. 그림은 Skia가 그리고, 이 뷰는 제스처만 받는다.
 * 끌어 옮기고, 두 손가락으로 크기·회전, 아래 휴지통에 놓으면 지운다. 글자는 눌러서 고친다.
 */
export function LayerHandle({
  layer,
  frame,
  baseSize,
  label,
  onChange,
  onRemove,
  onEdit,
  onDragChange,
}: LayerHandleProps) {
  const { t } = useTranslation();
  const start = useSharedValue<LayerTransform>(layer.transform);
  const { transform } = layer;
  const width = Math.max(MIN_TOUCH, baseSize.width * transform.scale);
  const height = Math.max(MIN_TOUCH, baseSize.height * transform.scale);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .maxPointers(1)
    .onStart(() => {
      start.value = layer.transform;
      onDragChange(true);
    })
    .onUpdate((event) => {
      onChange({
        ...layer.transform,
        x: start.value.x + event.translationX / frame.width,
        y: start.value.y + event.translationY / frame.height,
      });
    })
    .onEnd((event) => {
      const x = start.value.x * frame.width + event.translationX;
      const y = start.value.y * frame.height + event.translationY;
      if (isOverTrash(x, y, frame)) onRemove();
    })
    .onFinalize(() => onDragChange(false));
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart(() => {
      start.value = layer.transform;
    })
    .onUpdate((event) => {
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, start.value.scale * event.scale));
      onChange({ ...layer.transform, scale });
    });
  const rotate = Gesture.Rotation()
    .runOnJS(true)
    .onStart(() => {
      start.value = layer.transform;
    })
    .onUpdate((event) => {
      onChange({ ...layer.transform, rotation: start.value.rotation + event.rotation });
    });
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd(() => onEdit?.());

  const actions = [
    ...(onEdit ? [{ name: 'edit', label: t('postEdit.editor.text.edit') }] : []),
    { name: 'remove', label: t('postEdit.editor.text.remove') },
  ];
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'edit') onEdit?.();
    if (event.nativeEvent.actionName === 'remove') onRemove();
  };

  return (
    <GestureDetector gesture={Gesture.Exclusive(Gesture.Simultaneous(pan, pinch, rotate), tap)}>
      <View
        accessible
        accessibilityLabel={label}
        accessibilityActions={actions}
        onAccessibilityAction={onAccessibilityAction}
        style={{
          position: 'absolute',
          left: transform.x * frame.width - width / 2,
          top: transform.y * frame.height - height / 2,
          width,
          height,
          transform: [{ rotate: `${transform.rotation}rad` }],
        }}
      />
    </GestureDetector>
  );
}
