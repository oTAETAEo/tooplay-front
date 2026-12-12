import { useQueryClient } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon, useToast } from '@/shared/ui';

import { usePostWorkout } from '../queries';
import type { PickedMedia } from '../types';
import {
  INITIAL_EDIT,
  isEdited,
  type EditLayer,
  type EditState,
  type StickerLayer,
  type TextColor,
  type TextLayer,
} from './edit-state';
import { textLayerBox } from './edited-photo';
import { AdjustSheet } from './adjust-sheet';
import { EditorCanvas } from './editor-canvas';
import { EditorThumbnails } from './editor-thumbnails';
import { EditorToolbar, type EditorTool } from './editor-toolbar';
import { FilterSheet } from './filter-sheet';
import { LayerHandle } from './layer-handle';
import { finishEditing } from './finish-editing';
import type { Size } from './geometry';
import { RatioSheet } from './ratio-sheet';
import { renderEditedPhoto } from './render-photo';
import { readSkiaImage } from './skia-photo';
import { StickerSheet } from './sticker-sheet';
import { availableStickers, stickerContent } from './sticker-text';
import { TextInputOverlay } from './text-input-overlay';
import { stickerBaseSize } from './workout-sticker';
import {
  useEditorFonts,
  useEditorLook,
  useWorkingImage,
  workingImageQuery,
} from './use-editor-assets';

/** 왼쪽 위 둥근 닫기 버튼(녹화 360×800 기준 지름 약 38) */
const CLOSE_SIZE = 38;
/** 위 줄 높이 */
const TOP_BAR_HEIGHT = 52;
/** 다음 알약 버튼 높이 */
const NEXT_HEIGHT = 36;
/** 도구 줄과 아래 줄 사이, 아래 줄 위아래 여백 */
const SECTION_GAP = 16;

type EditorStepProps = {
  /** 고른 순서. 사진은 편집할 수 있고 영상은 보이기만 한다 */
  items: PickedMedia[];
  /** 사진 파일 경로(uri)별 편집 상태 */
  edits: Record<string, EditState>;
  onEditsChange: (edits: Record<string, EditState>) => void;
  /** 운동 기록 스티커에 쓸 글 */
  postId: number;
  canAddMore: boolean;
  /** 닫기: 고르기 화면으로(편집은 버린다) */
  onBack: () => void;
  /** +: 고르기 화면으로(편집은 남긴다) */
  onAddMore: () => void;
  /** 다음: 편집한 사진은 새 파일, 나머지는 원본 그대로 */
  onDone: (picked: PickedMedia[]) => void;
};

/**
 * 사진 편집 화면(인스타그램 새 게시물 편집처럼): 검은 바탕, 가운데 큰 캔버스,
 * 도구 줄(텍스트, 오버레이, 필터, 수정, 비율), 아래 썸네일과 다음.
 */
export function EditorStep({
  items,
  edits,
  onEditsChange,
  postId,
  canAddMore,
  onBack,
  onAddMore,
  onDone,
}: EditorStepProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Size>({ width: 0, height: 0 });
  const [finishing, setFinishing] = useState(false);

  const current = items[Math.min(index, items.length - 1)];
  const isVideo = current.type === 'VIDEO';
  const state = edits[current.uri] ?? INITIAL_EDIT;
  const working = useWorkingImage(isVideo ? null : current.uri);
  const fonts = useEditorFonts();
  const look = useEditorLook();
  const workout = usePostWorkout(postId, true);
  const stickers = availableStickers(workout.data);
  const sticker = workout.data ? stickerContent(workout.data, t) : null;

  const setState = (next: EditState) => onEditsChange({ ...edits, [current.uri]: next });
  const updateLayer = (id: string, patch: Partial<EditLayer>) =>
    setState({
      ...state,
      layers: state.layers.map((layer) =>
        layer.id === id ? ({ ...layer, ...patch } as EditLayer) : layer,
      ),
    });
  const removeLayer = (id: string) =>
    setState({ ...state, layers: state.layers.filter((layer) => layer.id !== id) });

  // 텍스트 도구: 새 글자(layerId null) 또는 놓인 글자 고치기
  const [textEditing, setTextEditing] = useState<{ layerId: string | null } | null>(null);
  const editingLayer = state.layers.find(
    (layer): layer is TextLayer => layer.kind === 'text' && layer.id === textEditing?.layerId,
  );
  const finishText = (text: string, color: TextColor) => {
    const id = textEditing?.layerId ?? null;
    setTextEditing(null);
    if (id === null) {
      if (!text) return;
      const layer: TextLayer = { id: newLayerId(), kind: 'text', text, color, transform: CENTER };
      setState({ ...state, layers: [...state.layers, layer] });
    } else if (text) {
      updateLayer(id, { text, color });
    } else {
      removeLayer(id);
    }
  };
  const [draggingLayer, setDraggingLayer] = useState(false);
  const edited = items.map(
    (item) => item.type === 'PHOTO' && !!edits[item.uri] && isEdited(edits[item.uri]),
  );

  const close = () => {
    if (!edited.some(Boolean)) {
      onBack();
      return;
    }
    Alert.alert(t('postEdit.editor.discardTitle'), t('postEdit.editor.discardMessage'), [
      { text: t('postEdit.editor.sheet.cancel'), style: 'cancel' },
      { text: t('postEdit.editor.discard'), style: 'destructive', onPress: onBack },
    ]);
  };

  const next = async () => {
    if (!fonts) return;
    setFinishing(true);
    try {
      const picked = await finishEditing(
        items.map((media) => ({ media, state: edits[media.uri] })),
        async (item) => {
          const file = await queryClient.fetchQuery(workingImageQuery(item.media.uri));
          const image = await readSkiaImage(file.uri);
          return renderEditedPhoto({ image, state: item.state, fonts, look, sticker });
        },
      );
      onDone(picked);
    } catch {
      toast.show(t('postEdit.editor.renderFailed'));
      setFinishing(false);
    }
  };

  // 열린 도구 시트와 시트를 연 때의 편집(취소하면 되돌린다)
  const [sheet, setSheet] = useState<{ tool: EditorTool; start: EditState } | null>(null);
  const openTool = (tool: EditorTool) => {
    if (tool === 'text') setTextEditing({ layerId: null });
    else setSheet({ tool, start: state });
  };
  const sheetProps = {
    state,
    onChange: setState,
    onCancel: () => {
      if (sheet) setState(sheet.start);
      setSheet(null);
    },
    onDone: () => setSheet(null),
  };
  const sheetView = () => {
    switch (sheet?.tool) {
      case 'ratio':
        return <RatioSheet {...sheetProps} />;
      case 'adjust':
        return <AdjustSheet {...sheetProps} />;
      case 'filter':
        return <FilterSheet {...sheetProps} image={working.image} />;
      case 'overlay':
        return sticker ? (
          <StickerSheet
            styles={stickers}
            content={sticker}
            fonts={fonts}
            look={look}
            onPick={(style) => {
              const layer: StickerLayer = {
                id: newLayerId(),
                kind: 'sticker',
                style,
                transform: CENTER,
              };
              setState({ ...state, layers: [...state.layers, layer] });
              setSheet(null);
            }}
            onCancel={sheetProps.onCancel}
            onDone={sheetProps.onDone}
          />
        ) : null;
      default:
        return null;
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.mediaBackground }]}>
      {/* 편집 화면은 테마와 상관없이 어두운 바탕이라 상태 표시줄 글자를 밝게 둔다 */}
      <StatusBar style="light" />
      <View style={[styles.topBar, { marginTop: insets.top }]}>
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t('postEdit.close')}
          style={[
            styles.close,
            { borderRadius: radius.full, backgroundColor: colors.mediaControl },
          ]}
        >
          <Icon name="close" color={colors.mediaText} size={22} />
        </Pressable>
      </View>

      <View
        style={styles.canvasArea}
        onLayout={(event) =>
          setBox({
            width: event.nativeEvent.layout.width,
            height: event.nativeEvent.layout.height,
          })
        }
      >
        {isVideo ? (
          <AppText variant="s" style={{ color: colors.mediaTextSecondary }}>
            {t('postEdit.editor.videoNoTools')}
          </AppText>
        ) : working.isError ? (
          <AppText variant="s" style={{ color: colors.mediaTextSecondary }}>
            {t('postEdit.editor.loadFailed')}
          </AppText>
        ) : (
          <EditorCanvas
            image={working.image}
            state={state}
            box={box}
            fonts={fonts}
            look={look}
            hiddenLayerId={textEditing?.layerId ?? null}
            sticker={sticker}
            onCropChange={(crop) => setState({ ...state, crop })}
          >
            {(frame) => (
              <>
                {state.layers.map((layer) => (
                  <LayerHandle
                    key={layer.id}
                    layer={layer}
                    frame={frame}
                    baseSize={
                      layer.kind === 'sticker'
                        ? stickerBaseSize(layer.style, frame.width)
                        : fonts
                          ? textLayerBox({ ...layer, transform: CENTER }, frame, fonts)
                          : { width: 0, height: 0 }
                    }
                    label={
                      layer.kind === 'text'
                        ? t('postEdit.editor.text.layer', { text: layer.text })
                        : t('postEdit.editor.overlay.layer')
                    }
                    onChange={(transform) => updateLayer(layer.id, { transform })}
                    onRemove={() => removeLayer(layer.id)}
                    onEdit={
                      layer.kind === 'text'
                        ? () => setTextEditing({ layerId: layer.id })
                        : undefined
                    }
                    onDragChange={setDraggingLayer}
                  />
                ))}
                {draggingLayer && (
                  <View
                    pointerEvents="none"
                    accessibilityLabel={t('postEdit.editor.text.trash')}
                    style={[
                      styles.trash,
                      {
                        left: frame.width / 2 - TRASH_SIZE / 2,
                        borderRadius: radius.full,
                        backgroundColor: colors.mediaControl,
                      },
                    ]}
                  >
                    <Icon name="delete" size={22} color={colors.mediaText} />
                  </View>
                )}
              </>
            )}
          </EditorCanvas>
        )}
      </View>

      {sheet ? (
        sheetView()
      ) : (
        <>
          <EditorToolbar
            disabled={isVideo || working.isError}
            overlayDisabled={stickers.length === 0}
            onPress={openTool}
          />

          <View style={[styles.bottom, { paddingBottom: insets.bottom + SECTION_GAP / 2 }]}>
            <View style={styles.thumbs}>
              <EditorThumbnails
                items={items}
                current={index}
                edited={edited}
                canAdd={canAddMore}
                onSelect={setIndex}
                onAdd={onAddMore}
              />
            </View>
            <Pressable
              onPress={next}
              disabled={finishing || !fonts}
              accessibilityRole="button"
              accessibilityLabel={
                finishing ? t('postEdit.editor.rendering') : t('postEdit.editor.next')
              }
              accessibilityState={{ disabled: finishing || !fonts, busy: finishing }}
              style={[styles.next, { borderRadius: radius.full, backgroundColor: colors.primary }]}
            >
              {finishing ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <>
                  <AppText variant="m" style={{ color: colors.onPrimary }}>
                    {t('postEdit.editor.next')}
                  </AppText>
                  <Icon name="arrowForward" size={18} color={colors.onPrimary} />
                </>
              )}
            </Pressable>
          </View>
        </>
      )}

      {textEditing && (
        <TextInputOverlay
          initial={
            editingLayer ? { text: editingLayer.text, color: editingLayer.color } : undefined
          }
          look={look}
          onDone={finishText}
        />
      )}
    </View>
  );
}

const CENTER = { x: 0.5, y: 0.5, scale: 1, rotation: 0 };
/** 휴지통 지름 */
const TRASH_SIZE = 48;

function newLayerId() {
  return `layer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    height: TOP_BAR_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: layout.screenMargin - 4,
  },
  close: {
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SECTION_GAP,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: layout.screenMargin,
    paddingTop: SECTION_GAP,
  },
  thumbs: { flex: 1 },
  trash: {
    position: 'absolute',
    bottom: 12,
    width: TRASH_SIZE,
    height: TRASH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  next: {
    height: NEXT_HEIGHT,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
