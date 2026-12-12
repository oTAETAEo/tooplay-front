import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Animated,
  Linking,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMonthDay } from '@/shared/lib/date';
import { fontFamily, layout, useTheme } from '@/shared/theme';
import {
  AppText,
  EmptyView,
  ErrorView,
  Icon,
  LoadingView,
  VideoBadge,
  useToast,
} from '@/shared/ui';

import {
  collapseToPreview,
  pickLibraryMedia,
  toggleLibrarySelection,
  type LibrarySelection,
} from '../library-selection';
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
/**
 * 아래 영역(앨범 줄, 권한 안내, 격자)은 미리보기 위에 겹친 바텀시트 모양이다(인스타그램 새 게시물처럼).
 * 윗모서리를 둥글게 해 미리보기 아래를 이만큼 덮는다. 격자를 올리면 시트가 미리보기를 덮으며 올라간다.
 */
const SHEET_RADIUS = 16;
/** 격자: 4열, 칸 사이 1(인스타그램 새 게시물 격자처럼 거의 붙어 있다) */
const COLUMNS = 4;
const GRID_GAP = 1;
/** 미리보기 왼쪽 아래 채우기 버튼(녹화 기준 지름 약 32) */
const FIT_BUTTON = 32;
/** 손을 뗀 뒤 날짜를 숨기기까지 */
const DATE_HIDE_MS = 1000;

const EMPTY: LibrarySelection = { selected: [], previewId: null };

type PickStepProps = {
  /** 더 고를 수 있는 개수(4 − 글에 이미 있는 미디어 수) */
  remaining: number;
  /** 편집 화면에서 돌아왔을 때 앞서 고른 것 */
  initialSelection?: LibrarySelection;
  /** 편집 화면의 +로 돌아왔으면 여러 장 고르기로 연다 */
  initialMultiple?: boolean;
  onClose: () => void;
  /** 다음: 조건을 통과한 파일(고른 순서)과 그 칸들 */
  onNext: (picked: PickedMedia[], selection: LibrarySelection) => void;
};

/**
 * 글에 넣을 사진·영상 고르기(인스타그램 새 게시물 화면처럼): 위 큰 미리보기, 앨범 줄, 4열 격자.
 * 평소에는 한 장, "선택"을 켜면 여러 장을 고른 순서대로 고른다. 격자를 올리면 미리보기가 접힌다.
 * 다음을 누르면 실제 파일을 꺼내 서버 조건을 확인하고, 통과한 것으로 편집 화면에 간다.
 */
export function PickStep({
  remaining,
  initialSelection,
  initialMultiple,
  onClose,
  onNext,
}: PickStepProps) {
  const { t } = useTranslation();
  const { colors, radius, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const toast = useToast();

  const [access, setAccess] = useState<LibraryAccess | null>(null);
  const [album, setAlbum] = useState<{ id: string | null; title: string } | null>(null);
  const [showAlbums, setShowAlbums] = useState(false);
  const [multiple, setMultiple] = useState(
    initialMultiple ?? (initialSelection?.selected.length ?? 0) > 1,
  );
  const [selection, setSelection] = useState<LibrarySelection>(initialSelection ?? EMPTY);
  const [fill, setFill] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [dateLabel, setDateLabel] = useState<string | null>(null);
  const [overlayHeight, setOverlayHeight] = useState(0);
  const [gridHeight, setGridHeight] = useState(0);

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

  const items = useMemo(
    () => assets.data?.pages.flatMap((page) => page.assets) ?? [],
    [assets.data],
  );
  // 한 장 고르기에서 아직 누르지 않았으면 첫 칸이 골라져 있다(인스타그램처럼)
  const current = useMemo<LibrarySelection>(
    () =>
      !multiple && selection.selected.length === 0 && items[0]
        ? { selected: [items[0]], previewId: items[0].id }
        : selection,
    [multiple, selection, items],
  );
  const preview =
    current.selected.find((item) => item.id === current.previewId) ?? items[0] ?? null;
  const previewSize = Math.min(width, height * PREVIEW_MAX_HEIGHT_RATIO);
  const tileSize = (width - GRID_GAP * (COLUMNS - 1)) / COLUMNS;
  const count = current.selected.length;

  const onTilePress = useCallback(
    (asset: LibraryAsset) => {
      const result = toggleLibrarySelection(current, asset, remaining, multiple);
      if (result.limitReached) toast.show(t('postEdit.picker.limit', { max: remaining }));
      setSelection(result.selection);
    },
    [current, remaining, multiple, toast, t],
  );

  const toggleMultiple = () => {
    setSelection(multiple ? collapseToPreview(current) : current);
    setMultiple(!multiple);
  };

  const next = async () => {
    setPreparing(true);
    const result = await pickLibraryMedia(current.selected);
    setPreparing(false);
    if (result.rejected) toast.show(t(`postEdit.media.${result.rejected}`));
    if (result.picked.length === 0) return;
    const keepPreview = result.accepted.some((item) => item.id === current.previewId);
    onNext(result.picked, {
      selected: result.accepted,
      previewId: keepPreview ? current.previewId : (result.accepted.at(-1)?.id ?? null),
    });
  };

  // 격자를 올리면 미리보기가 같이 올라가 접힌다. 앨범 줄은 머리 아래에 남는다.
  const [scrollY] = useState(() => new Animated.Value(0));
  const collapse = scrollY.interpolate({
    inputRange: [0, previewSize],
    outputRange: [0, -previewSize],
    extrapolate: 'clamp',
  });

  // 넘기는 동안 보이는 첫 줄의 날짜를 띄우고, 손을 떼고 멈추면 잠시 뒤 숨긴다
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (dragging || dateLabel === null) return;
    const timer = setTimeout(() => setDateLabel(null), DATE_HIDE_MS);
    return () => clearTimeout(timer);
  }, [dragging, dateLabel]);
  const rowHeight = tileSize + GRID_GAP;
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: true,
    listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const row = Math.floor(Math.max(0, y - previewSize) / rowHeight);
      const item = items[row * COLUMNS] ?? items.at(-1);
      if (item) setDateLabel(formatMonthDay(new Date(item.creationTime).toISOString()));
    },
  });

  const previewView = (
    <View
      style={[styles.preview, { height: previewSize, backgroundColor: colors.mediaBackground }]}
      accessibilityLabel={t('postEdit.picker.preview')}
    >
      {preview && (
        <Image
          testID="picker-preview-image"
          source={{ uri: preview.uri }}
          recyclingKey={preview.id}
          contentFit={fill ? 'cover' : 'contain'}
          style={StyleSheet.absoluteFill}
        />
      )}
      {preview?.type === 'video' && <VideoBadge />}
      {preview && (
        <Pressable
          onPress={() => setFill((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={t('postEdit.picker.fitPreview')}
          accessibilityState={{ selected: fill }}
          hitSlop={8}
          style={[
            styles.fitButton,
            { borderRadius: radius.full, backgroundColor: colors.mediaControl },
          ]}
        >
          <Icon name="openInFull" color={colors.mediaText} size={18} />
        </Pressable>
      )}
    </View>
  );

  const albumRow = (
    <View style={styles.albumRow}>
      <Pressable
        onPress={() => setShowAlbums((open) => !open)}
        accessibilityRole="button"
        accessibilityLabel={t('postEdit.picker.chooseAlbum')}
        accessibilityValue={{ text: album?.title ?? t('postEdit.picker.recent') }}
        accessibilityState={{ expanded: showAlbums }}
        style={styles.albumButton}
      >
        <AppText variant="m" numberOfLines={1} style={styles.albumTitle}>
          {album?.title ?? t('postEdit.picker.recent')}
        </AppText>
        <View style={showAlbums ? styles.flipped : undefined}>
          <Icon name="keyboardArrowDown" color={colors.text} size={20} />
        </View>
      </Pressable>
      {!showAlbums && (
        <View style={styles.albumRight}>
          {multiple && (
            <AppText variant="xs" tone="secondary">
              {t('postEdit.picker.selectedCount', { n: count, max: remaining })}
            </AppText>
          )}
          <Pressable
            onPress={toggleMultiple}
            accessibilityRole="button"
            accessibilityLabel={t('postEdit.picker.multiSelect')}
            accessibilityState={{ selected: multiple }}
            hitSlop={6}
            style={[
              styles.multiButton,
              {
                borderRadius: radius.full,
                backgroundColor: multiple ? colors.primary : colors.surfaceSubtle,
              },
            ]}
          >
            <Icon name="filterNone" size={16} color={multiple ? colors.onPrimary : colors.text} />
            <AppText variant="xs" style={{ color: multiple ? colors.onPrimary : colors.text }}>
              {t('postEdit.picker.multiSelectShort')}
            </AppText>
          </Pressable>
        </View>
      )}
    </View>
  );

  const limitedBanner = access === 'limited' && (
    <View style={styles.limited}>
      <AppText variant="xxs" tone="secondary" style={styles.limitedText}>
        {t('postEdit.picker.limited')}
      </AppText>
      <Pressable onPress={() => openLibrarySelection()} accessibilityRole="button" hitSlop={8}>
        <AppText variant="xs">{t('postEdit.picker.manage')}</AppText>
      </Pressable>
    </View>
  );

  // 바텀시트 머리: 미리보기 아래를 둥근 윗모서리로 덮고, 그 안에 앨범 줄과 권한 안내를 둔다
  const sheetHead = (
    <View
      style={[
        styles.sheetHead,
        {
          backgroundColor: colors.surface,
          borderTopLeftRadius: SHEET_RADIUS,
          borderTopRightRadius: SHEET_RADIUS,
        },
      ]}
    >
      {albumRow}
      {limitedBanner}
    </View>
  );

  /** 격자 대신 보일 상태 화면. 없으면 격자 */
  const stateView = () => {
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
    if (assets.isPending) return <LoadingView />;
    if (assets.isError) return <ErrorView error={assets.error} onRetry={() => assets.refetch()} />;
    if (items.length === 0) return <EmptyView title={t('postEdit.picker.empty')} />;
    return null;
  };

  const body = () => {
    if (granted && showAlbums) {
      return (
        <>
          {albumRow}
          <AlbumList
            albums={albums.data ?? []}
            selectedId={album?.id ?? null}
            onSelect={(nextAlbum) => {
              setAlbum(nextAlbum.id === null ? null : nextAlbum);
              setShowAlbums(false);
            }}
          />
        </>
      );
    }
    const state = stateView();
    if (state) {
      return (
        <>
          {granted && previewView}
          {granted ? sheetHead : limitedBanner}
          <View style={styles.body}>{state}</View>
        </>
      );
    }
    return (
      <View style={styles.body}>
        <Animated.FlatList
          testID="picker-grid"
          data={items}
          keyExtractor={(item) => item.id}
          numColumns={COLUMNS}
          columnWrapperStyle={styles.gridRow}
          onLayout={(event) => setGridHeight(event.nativeEvent.layout.height)}
          // 칸이 적어도 미리보기를 끝까지 접을 수 있게 목록을 화면보다 미리보기만큼 길게 둔다
          contentContainerStyle={{
            gap: GRID_GAP,
            paddingTop: overlayHeight,
            paddingBottom: insets.bottom,
            minHeight: gridHeight > 0 ? gridHeight + previewSize : undefined,
          }}
          // 반쯤 접다 놓으면 펼침(0)이나 접힘(미리보기 높이)으로 맞춘다. 접힌 뒤로는 자유롭게 넘긴다
          snapToOffsets={[0, previewSize]}
          snapToEnd={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => setDragging(true)}
          onScrollEndDrag={() => setDragging(false)}
          onMomentumScrollBegin={() => setDragging(true)}
          onMomentumScrollEnd={() => setDragging(false)}
          onEndReached={() =>
            assets.hasNextPage && !assets.isFetchingNextPage && assets.fetchNextPage()
          }
          onEndReachedThreshold={1}
          renderItem={({ item }) => {
            const index = current.selected.findIndex((picked) => picked.id === item.id);
            return (
              <LibraryTile
                asset={item}
                size={tileSize}
                order={index < 0 ? null : index + 1}
                previewing={index >= 0 && item.id === current.previewId}
                multiple={multiple}
                onPress={onTilePress}
              />
            );
          }}
          extraData={current}
        />
        <Animated.View
          style={[styles.overlay, { transform: [{ translateY: collapse }] }]}
          onLayout={(event) => setOverlayHeight(event.nativeEvent.layout.height)}
        >
          {previewView}
          {sheetHead}
        </Animated.View>
        {dateLabel && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.dateBadge,
              {
                top: overlayHeight + 8,
                borderRadius: radius.full,
                backgroundColor: colors.mediaControl,
                transform: [{ translateY: collapse }],
              },
            ]}
          >
            <AppText variant="xs" style={{ color: colors.mediaText }}>
              {dateLabel}
            </AppText>
          </Animated.View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.header, { paddingTop: insets.top, backgroundColor: colors.surface }]}>
        <View style={styles.bar}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('postEdit.close')}
            style={[styles.touch, styles.left]}
          >
            <Icon name="close" color={colors.text} />
          </Pressable>
          <AppText variant="m" accessibilityRole="header" style={styles.title}>
            {t('postEdit.picker.title')}
          </AppText>
          <Pressable
            onPress={next}
            disabled={count === 0 || preparing}
            accessibilityRole="button"
            accessibilityLabel={preparing ? t('postEdit.picker.preparing') : undefined}
            accessibilityState={{ disabled: count === 0 || preparing, busy: preparing }}
            style={styles.right}
          >
            {preparing ? (
              <ActivityIndicator color={colors.link} />
            ) : (
              <AppText
                variant="s"
                style={{ color: count === 0 ? colors.textDisabled : colors.link }}
              >
                {t('postEdit.picker.next')}
              </AppText>
            )}
          </Pressable>
        </View>
      </View>
      {body()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { zIndex: 1 },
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
  fitButton: {
    position: 'absolute',
    left: 12,
    bottom: 12 + SHEET_RADIUS,
    width: FIT_BUTTON,
    height: FIT_BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumRow: {
    height: ALBUM_ROW_HEIGHT,
    paddingHorizontal: layout.screenMargin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  albumButton: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 },
  title: { fontFamily: fontFamily.semiBold },
  albumTitle: { flexShrink: 1, fontFamily: fontFamily.semiBold },
  // 윗모서리만큼 미리보기를 덮고 그만큼 위를 비워, 앨범 줄 자리는 그대로 둔다(접혔을 때 잘리지 않게)
  sheetHead: { marginTop: -SHEET_RADIUS, paddingTop: SHEET_RADIUS },
  albumRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  multiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 12,
  },
  flipped: { transform: [{ rotate: '180deg' }] },
  limited: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    paddingTop: 4,
    paddingBottom: 12,
    gap: 16,
  },
  limitedText: { flex: 1, fontFamily: fontFamily.regular },
  body: { flex: 1, overflow: 'hidden' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0 },
  dateBadge: {
    position: 'absolute',
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  gridRow: { gap: GRID_GAP },
});
