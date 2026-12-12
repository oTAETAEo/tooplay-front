import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, useTheme } from '@/shared/theme';
import {
  AppText,
  EmptyView,
  ErrorView,
  Icon,
  LoadingView,
  ToastProvider,
  VideoBadge,
  useToast,
} from '@/shared/ui';

import {
  pickLibraryMedia,
  toggleLibrarySelection,
  type LibrarySelection,
} from '../library-selection';
import type { MediaRejectReason } from '../media-file';
import {
  ensureLibraryAccess,
  openLibrarySelection,
  type LibraryAccess,
  type LibraryAsset,
} from '../media-library';
import { useLibraryAlbums, useLibraryAssets, useLibraryChangeRefresh } from '../queries';
import type { PickedMedia } from '../types';
import { AlbumList } from './album-list';
import { LibraryTile } from './library-tile';

/** 상단 바 높이와 닫기 터치 영역(글 수정 화면 머리와 같다) */
const HEADER_HEIGHT = 48;
const TOUCH = 44;
/** 큰 미리보기: 화면 너비의 정사각형, 다만 화면 높이의 40%를 넘지 않는다(360×800에서 320) */
const PREVIEW_MAX_HEIGHT_RATIO = 0.4;
/** 앨범 이름 줄 높이 */
const ALBUM_ROW_HEIGHT = 48;
/** 격자: 4열, 칸 사이 1(인스타그램 새 게시물 격자처럼 거의 붙어 있다) */
const COLUMNS = 4;
const GRID_GAP = 1;

type MediaPickerProps = {
  visible: boolean;
  /** 더 고를 수 있는 개수(4 − 지금 미디어 수) */
  remaining: number;
  onClose: () => void;
  /** 추가를 누르면 고른 순서대로. 조건에 맞지 않아 뺀 것이 있으면 첫 이유 */
  onPicked: (picked: PickedMedia[], rejected: MediaRejectReason | null) => void;
};

/**
 * 글에 넣을 사진·영상 고르기(인스타그램 새 게시물 화면처럼): 위 큰 미리보기, 앨범 고르기, 4열 격자.
 * 칸을 누르면 고른 순서대로 번호가 붙는다. 전체 화면 모달이라 토스트는 모달 안에 따로 둔다.
 */
export function MediaPicker({ visible, remaining, onClose, onPicked }: MediaPickerProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <ToastProvider>
        <PickerBody remaining={remaining} onClose={onClose} onPicked={onPicked} />
      </ToastProvider>
    </Modal>
  );
}

function PickerBody({ remaining, onClose, onPicked }: Omit<MediaPickerProps, 'visible'>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const toast = useToast();

  const [access, setAccess] = useState<LibraryAccess | null>(null);
  const [album, setAlbum] = useState<{ id: string | null; title: string } | null>(null);
  const [showAlbums, setShowAlbums] = useState(false);
  const [selection, setSelection] = useState<LibrarySelection>({ selected: [], previewId: null });
  const [adding, setAdding] = useState(false);

  // 열 때 권한을 확인하고, 아직 묻지 않았으면 묻는다(시스템 창)
  useEffect(() => {
    let alive = true;
    ensureLibraryAccess()
      .then((result) => alive && setAccess(result))
      .catch(() => alive && setAccess('denied'));
    return () => {
      alive = false;
    };
  }, []);

  const granted = access === 'all' || access === 'limited';
  const assets = useLibraryAssets(album?.id ?? null, granted);
  const albums = useLibraryAlbums(granted);
  useLibraryChangeRefresh(granted);

  const items = assets.data?.pages.flatMap((page) => page.assets) ?? [];
  const preview =
    selection.selected.find((item) => item.id === selection.previewId) ?? items[0] ?? null;
  const previewSize = Math.min(width, height * PREVIEW_MAX_HEIGHT_RATIO);
  const tileSize = (width - GRID_GAP * (COLUMNS - 1)) / COLUMNS;
  const count = selection.selected.length;

  const onTilePress = useCallback(
    (asset: LibraryAsset) => {
      const result = toggleLibrarySelection(selection, asset, remaining);
      if (result.limitReached) toast.show(t('postEdit.picker.limit', { max: remaining }));
      setSelection(result.selection);
    },
    [selection, remaining, toast, t],
  );

  const add = async () => {
    setAdding(true);
    const result = await pickLibraryMedia(selection.selected);
    onPicked(result.picked, result.rejected);
  };

  const body = () => {
    if (access === null) return <LoadingView />;
    if (!granted) {
      return (
        <EmptyView
          title={t('postEdit.picker.noAccess')}
          action={{
            label: t('postEdit.media.openSettings'),
            onPress: () => Linking.openSettings(),
          }}
        />
      );
    }
    if (showAlbums) {
      return (
        <AlbumList
          albums={albums.data ?? []}
          selectedId={album?.id ?? null}
          onSelect={(next) => {
            setAlbum(next.id === null ? null : next);
            setShowAlbums(false);
          }}
        />
      );
    }
    if (assets.isPending) return <LoadingView />;
    if (assets.isError) return <ErrorView error={assets.error} onRetry={() => assets.refetch()} />;
    if (items.length === 0) return <EmptyView title={t('postEdit.picker.empty')} />;
    return (
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        numColumns={COLUMNS}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={{ gap: GRID_GAP, paddingBottom: insets.bottom }}
        onEndReached={() =>
          assets.hasNextPage && !assets.isFetchingNextPage && assets.fetchNextPage()
        }
        onEndReachedThreshold={1}
        renderItem={({ item }) => {
          const index = selection.selected.findIndex((picked) => picked.id === item.id);
          return (
            <LibraryTile
              asset={item}
              size={tileSize}
              order={index < 0 ? null : index + 1}
              previewing={index >= 0 && item.id === selection.previewId}
              onPress={onTilePress}
            />
          );
        }}
        extraData={selection}
      />
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.bar}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('postEdit.close')}
            style={[styles.touch, styles.left]}
          >
            <Icon name="close" color={colors.text} />
          </Pressable>
          <AppText variant="l" accessibilityRole="header">
            {t('postEdit.picker.title')}
          </AppText>
          <Pressable
            onPress={add}
            disabled={count === 0 || adding}
            accessibilityRole="button"
            accessibilityLabel={adding ? t('postEdit.picker.adding') : undefined}
            accessibilityState={{ disabled: count === 0 || adding, busy: adding }}
            style={styles.right}
          >
            {adding ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <AppText
                variant="m"
                style={{ color: count === 0 ? colors.textDisabled : colors.primary }}
              >
                {count === 0
                  ? t('postEdit.picker.add')
                  : t('postEdit.picker.addCount', { n: count })}
              </AppText>
            )}
          </Pressable>
        </View>
      </View>

      {granted && !showAlbums && (
        <View
          style={[styles.preview, { height: previewSize, backgroundColor: colors.mediaBackground }]}
          accessibilityLabel={t('postEdit.picker.preview')}
        >
          {preview && (
            <Image
              source={{ uri: preview.uri }}
              recyclingKey={preview.id}
              contentFit="contain"
              style={StyleSheet.absoluteFill}
            />
          )}
          {preview?.type === 'video' && <VideoBadge />}
        </View>
      )}

      {granted && (
        <View style={styles.albumRow}>
          <Pressable
            onPress={() => setShowAlbums((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={t('postEdit.picker.chooseAlbum')}
            accessibilityValue={{ text: album?.title ?? t('postEdit.picker.recent') }}
            accessibilityState={{ expanded: showAlbums }}
            style={styles.albumButton}
          >
            <AppText variant="l" numberOfLines={1} style={styles.albumTitle}>
              {album?.title ?? t('postEdit.picker.recent')}
            </AppText>
            <View style={showAlbums ? styles.flipped : undefined}>
              <Icon name="keyboardArrowDown" color={colors.text} size={20} />
            </View>
          </Pressable>
          <AppText variant="s" tone="secondary">
            {t('postEdit.picker.selectedCount', { n: count, max: remaining })}
          </AppText>
        </View>
      )}

      {access === 'limited' && !showAlbums && (
        <View style={[styles.limited, { backgroundColor: colors.surfaceSubtle }]}>
          <AppText variant="s" tone="secondary" style={styles.limitedText}>
            {t('postEdit.picker.limited')}
          </AppText>
          <Pressable onPress={() => openLibrarySelection()} accessibilityRole="button" hitSlop={8}>
            <AppText variant="s" style={{ color: colors.primary }}>
              {t('postEdit.picker.selectMore')}
            </AppText>
          </Pressable>
        </View>
      )}

      <View style={styles.body}>{body()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {},
  bar: { height: HEADER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  touch: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  left: { position: 'absolute', left: 10 },
  right: {
    position: 'absolute',
    right: layout.screenMargin - 4,
    minWidth: TOUCH,
    height: TOUCH,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: { width: '100%' },
  albumRow: {
    height: ALBUM_ROW_HEIGHT,
    paddingHorizontal: layout.screenMargin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  albumButton: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 },
  albumTitle: { flexShrink: 1 },
  flipped: { transform: [{ rotate: '180deg' }] },
  limited: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    paddingVertical: 8,
    gap: 8,
  },
  limitedText: { flex: 1 },
  body: { flex: 1 },
  gridRow: { gap: GRID_GAP },
});
