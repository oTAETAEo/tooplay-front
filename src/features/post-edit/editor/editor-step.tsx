import { useQueryClient } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, layout, useTheme } from '@/shared/theme';
import { AppText, Icon, PageDots, useToast } from '@/shared/ui';

import { usePostWorkout } from '../queries';
import type { PickedMedia } from '../types';
import {
  INITIAL_EDIT,
  isEdited,
  type EditLayer,
  type EditState,
  type StickerLayer,
  type TextLayer,
  type TextStyle,
} from './edit-state';
import { textLayerBox } from './edited-photo';
import { AdjustSheet } from './adjust-sheet';
import { confirmDiscard, hasEdits } from './discard';
import { EditorCanvas } from './editor-canvas';
import { slideDownByOwnHeight, slideUpFromOwnHeight } from './editor-sheet';
import { EditorThumbnails } from './editor-thumbnails';
import { EditorToolbar, type EditorTool } from './editor-toolbar';
import { FilterSheet } from './filter-sheet';
import { LayerHandle } from './layer-handle';
import { finishEditing } from './finish-editing';
import { frameSize, type Size } from './geometry';
import { RatioSheet } from './ratio-sheet';
import { renderEditedPhoto } from './render-photo';
import { readSkiaImage } from './skia-photo';
import { StickerSheet } from './sticker-sheet';
import { availableStickers, stickerContent } from './sticker-text';
import { TextEditorOverlay } from './text-editor-overlay';
import { stickerBaseSize } from './workout-sticker';
import {
  useEditorFonts,
  useEditorLook,
  useWorkingImage,
  workingImageQuery,
} from './use-editor-assets';

/**
 * 인스타그램 편집 화면 스크린샷(402pt 너비) 기준.
 * 닫기 원 지름 41(가운데가 안전 영역 위 끝에서 약 18 아래), 위 줄은 안전 영역보다 조금 위에서 시작한다
 */
const CLOSE_SIZE = 41;
const TOP_BAR_HEIGHT = 56;
const TOP_BAR_LIFT = 10;
/** 다음 알약 높이 37 */
const NEXT_HEIGHT = 37;
/** 사진 아래 장 위치 점 줄 높이(사진 끝에서 점까지 약 29) */
const DOTS_ROW_HEIGHT = 44;
/** 도구 줄과 아래 줄 사이 약 29 */
const SECTION_GAP = 28;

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
  const { colors, radius, scheme } = useTheme();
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

  // 같이 도는 제스처(확대+회전, 이동+확대)는 다시 그리기 전에 콜백이 잇달아 온다. 렌더 때 값으로 만들면
  // 뒤 콜백이 앞 콜백의 값을 덮으니, 마지막으로 보낸 편집을 들고 그 위에 바꾼다
  const latestEdits = useRef(edits);
  useLayoutEffect(() => {
    latestEdits.current = edits;
  }, [edits]);
  const updateState = (update: (state: EditState) => EditState) => {
    const base = latestEdits.current;
    const next = { ...base, [current.uri]: update(base[current.uri] ?? INITIAL_EDIT) };
    latestEdits.current = next;
    onEditsChange(next);
  };
  const setState = (next: EditState) => updateState(() => next);
  const updateLayer = (id: string, update: (layer: EditLayer) => EditLayer) =>
    updateState((s) => ({
      ...s,
      layers: s.layers.map((layer) => (layer.id === id ? update(layer) : layer)),
    }));
  const removeLayer = (id: string) =>
    updateState((s) => ({ ...s, layers: s.layers.filter((layer) => layer.id !== id) }));

  // 텍스트 도구: 새 글자(layerId null) 또는 놓인 글자 고치기
  const [textEditing, setTextEditing] = useState<{ layerId: string | null } | null>(null);
  const editingLayer = state.layers.find(
    (layer): layer is TextLayer => layer.kind === 'text' && layer.id === textEditing?.layerId,
  );
  const finishText = (text: string, style: TextStyle) => {
    const id = textEditing?.layerId ?? null;
    setTextEditing(null);
    if (id === null) {
      if (!text) return;
      const layer: TextLayer = { id: newLayerId(), kind: 'text', text, style, transform: CENTER };
      setState({ ...state, layers: [...state.layers, layer] });
    } else if (text) {
      updateLayer(id, (l) => (l.kind === 'text' ? { ...l, text, style } : l));
    } else {
      removeLayer(id);
    }
  };
  const [draggingLayer, setDraggingLayer] = useState(false);
  const edited = items.map(
    (item) => item.type === 'PHOTO' && !!edits[item.uri] && isEdited(edits[item.uri]),
  );

  const close = () => {
    if (hasEdits(items, edits)) confirmDiscard(t, onBack);
    else onBack();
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
    <View style={[styles.screen, { backgroundColor: colors.mediaEditorBackground }]}>
      {/* 고르기·편집은 다크로 묶여 있어(media-flow.tsx) 상태 표시줄 글자가 밝게 나온다 */}
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.topBar, { marginTop: Math.max(0, insets.top - TOP_BAR_LIFT) }]}>
        <Pressable
          onPress={close}
          disabled={finishing}
          accessibilityRole="button"
          accessibilityLabel={t('postEdit.close')}
          accessibilityState={{ disabled: finishing }}
          style={[styles.close, { borderRadius: radius.full, backgroundColor: colors.mediaTool }]}
        >
          <Icon name="close" color={colors.mediaText} size={24} />
        </Pressable>
      </View>

      <View
        style={styles.canvasArea}
        // 결과 사진을 만드는 동안 사진·글자·스티커를 옮기지 못하게 한다(옮겨도 결과에 들어가지 않는다)
        pointerEvents={finishing ? 'none' : 'auto'}
        onLayout={(event) =>
          setBox({
            width: event.nativeEvent.layout.width,
            height: event.nativeEvent.layout.height,
          })
        }
      >
        {isVideo ? (
          <AppText variant="s" style={[styles.areaMessage, { color: colors.mediaTextSecondary }]}>
            {t('postEdit.editor.videoNoTools')}
          </AppText>
        ) : working.isError ? (
          <AppText variant="s" style={[styles.areaMessage, { color: colors.mediaTextSecondary }]}>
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
            onCropChange={(update) => updateState((s) => ({ ...s, crop: update(s.crop) }))}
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
                          ? textLayerBox({ ...layer, transform: CENTER }, frame, fonts, look)
                          : { width: 0, height: 0 }
                    }
                    label={
                      layer.kind === 'text'
                        ? t('postEdit.editor.text.layer', { text: layer.text })
                        : t('postEdit.editor.overlay.layer')
                    }
                    onChange={(patch) =>
                      updateLayer(layer.id, (l) => ({
                        ...l,
                        transform: { ...l.transform, ...patch },
                      }))
                    }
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

      {/* 화면을 처음 열 때는 도구 줄을 올리지 않고, 시트를 닫고 돌아올 때만 올린다 */}
      <LayoutAnimationConfig skipEntering>
        {sheet ? (
          sheetView()
        ) : (
          // 도구 시트가 올라오는 동안 도구 줄과 썸네일도 같이 내려가, 아래가 잠깐 비지 않는다
          <Animated.View entering={slideUpFromOwnHeight} exiting={slideDownByOwnHeight}>
            <View style={styles.dots}>
              <PageDots
                count={items.length}
                index={index}
                activeColor={colors.mediaText}
                inactiveColor={colors.mediaTextSecondary}
              />
            </View>
            <EditorToolbar
              disabled={isVideo || working.isError || finishing}
              overlayDisabled={stickers.length === 0}
              onPress={openTool}
            />

            <View style={[styles.bottom, { paddingBottom: insets.bottom + 4 }]}>
              <View style={styles.thumbs}>
                <EditorThumbnails
                  items={items}
                  current={index}
                  edited={edited}
                  canAdd={canAddMore}
                  onSelect={setIndex}
                  onAdd={onAddMore}
                  disabled={finishing}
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
                style={[
                  styles.next,
                  { borderRadius: radius.full, backgroundColor: colors.mediaAccent },
                ]}
              >
                {finishing ? (
                  <ActivityIndicator color={colors.mediaText} />
                ) : (
                  <>
                    <AppText variant="xxs" style={[styles.nextText, { color: colors.mediaText }]}>
                      {t('postEdit.editor.next')}
                    </AppText>
                    <Icon name="arrowForward" size={16} color={colors.mediaText} />
                  </>
                )}
              </Pressable>
            </View>
          </Animated.View>
        )}
      </LayoutAnimationConfig>

      {textEditing && (
        <TextEditorOverlay
          initial={
            editingLayer ? { text: editingLayer.text, style: editingLayer.style } : undefined
          }
          frameWidth={
            working.image
              ? frameSize(
                  state.ratio,
                  { width: working.image.width(), height: working.image.height() },
                  box,
                  state.rotate90,
                ).width
              : 0
          }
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
  // 캔버스는 영역을 꽉 채우는 크기(box)로 그리고 가운데 맞춤은 캔버스 안에서 한다. 영역 위쪽에 붙여 두어야
  // 시트가 열려 영역이 줄어든 첫 프레임에 옛 크기 캔버스가 가운데로 다시 맞춰지며 튀지 않는다
  canvasArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  // 사진 대신 보이는 안내 글은 영역 가운데에 둔다
  areaMessage: { marginVertical: 'auto' },
  dots: { height: DOTS_ROW_HEIGHT, justifyContent: 'center', alignItems: 'center' },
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
    minWidth: 56,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  nextText: { fontFamily: fontFamily.medium },
});
