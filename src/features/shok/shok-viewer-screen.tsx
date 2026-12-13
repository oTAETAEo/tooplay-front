import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useShokTiles, type ShokTile } from '@/shared/api/shok-tiles';
import { getErrorMessage } from '@/shared/i18n';
import { getMediaSheetTop, mediaShrink } from '@/shared/lib/media-sheet';
import { useSkeletonTiming } from '@/shared/lib/use-skeleton-timing';
import { useTheme } from '@/shared/theme';
import { Icon, iconShadow, useToast } from '@/shared/ui';

import { ShokSkeleton } from './components/shok-skeleton';
import { ShokViewerPage } from './components/shok-viewer-page';
import { useRecordShokView } from './queries';
import { useShokItemActions } from './use-shok-item-actions';
import { SHOK_VIEWABILITY, useShokPaging } from './use-shok-paging';
import { useLightStatusBar, useShokVisible } from './use-shok-visible';

/** 뒤로 가기 아이콘 크기. 다른 쌓이는 화면(팔로우 목록, 최근 검색)의 뒤로 가기와 같다 */
const BACK_ICON_SIZE = 28;

type ShokViewerScreenProps = {
  /** 처음 볼 글 */
  postId: number;
  /** 목록 출처. 있으면 그 쇽 검색 결과, 없으면 둘러보기 */
  keyword?: string;
  /** 내 사용자 id. 내 글에는 팔로우 버튼을 보이지 않는다 */
  myUserId: number | null;
  onBack: () => void;
};

/**
 * 검색 탭 격자에서 한 칸을 눌러 여는 이어 보기(docs/superpowers/specs/2026-12-12-search-tab-design.md "넘겨 보기").
 * 격자와 같은 목록 캐시를 같은 순서로 쇽 탭처럼 한 장씩 넘겨 보고, 끝에 가까워지면 다음 페이지를 받는다(격자에도 붙는다).
 * 열 때 목록을 다시 받지 않는다. 다시 받으면 앞에 새 글이 끼어 누른 글의 위치가 밀린다(격자 목록은 staleTime이 Infinity).
 */
export function ShokViewerScreen({ postId, keyword, myUserId, onBack }: ShokViewerScreenProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const visible = useShokVisible();
  // 탭 안이 아니라 루트 Stack에 바로 올라간 화면이라 자기 옵션을 바꾼다
  useLightStatusBar(visible, 'self');
  const tiles = useShokTiles({ keyword });
  const loadingPhase = useSkeletonTiming(tiles.isPending);
  const { height: windowHeight } = useWindowDimensions();

  // 댓글 시트가 올라오면 글 위의 버튼과 글자처럼 뒤로 버튼도 흐려진다(shared/lib/media-sheet).
  // 이어 보기 글 한 장은 화면 끝까지 그리므로 글 높이 대신 창 높이로 계산한다
  const sheetTop = getMediaSheetTop();
  const backStyle = useAnimatedStyle(() => ({
    opacity: mediaShrink({ sheetTop: sheetTop.value, topInset: insets.top, height: windowHeight })
      .overlayOpacity,
  }));

  const list = uniqueByPostId(tiles.data?.pages.flatMap((page) => page.posts) ?? []);
  const startIndex = list.findIndex((tile) => tile.postId === postId);

  const loadMore = () => {
    if (!tiles.hasNextPage || tiles.isFetchingNextPage) return;
    tiles.fetchNextPage().then((result) => {
      if (result.isError) toast.show(getErrorMessage(result.error));
    });
  };

  const body = () => {
    // 캐시에 목록이 없으면(앱을 다시 켠 뒤 등) 첫 페이지를 받는다. 그동안 쇽 탭처럼 뼈대를 보인다
    if (loadingPhase === 'blank') return null;
    if (loadingPhase === 'skeleton')
      return <ShokSkeleton key="skeleton" bottomInset={insets.bottom} />;
    if (startIndex >= 0)
      return (
        <ShokViewerFeed
          key="list"
          tiles={list}
          startIndex={startIndex}
          visible={visible}
          myUserId={myUserId}
          loadMore={loadMore}
          loadingMore={tiles.isFetchingNextPage}
        />
      );
    // 첫 페이지에 없으면 다음 페이지를 넘겨 찾지 않고 그 글 하나만 보인다(목록을 못 받았을 때도)
    return (
      <ShokViewerFeed
        key="single"
        tiles={[{ postId, previewMedia: null, viewCount: null }]}
        startIndex={0}
        visible={visible}
        myUserId={myUserId}
        loadingMore={false}
      />
    );
  };

  return (
    <View
      testID="shok-viewer-screen"
      style={[styles.screen, { backgroundColor: colors.mediaBackground }]}
    >
      {body()}
      {/* 미디어 위에 겹친다. 흰 아이콘이 밝은 사진 위에서도 보이게 그림자를 깐다 */}
      <Animated.View
        testID="shok-viewer-back"
        style={[
          styles.back,
          { top: insets.top + spacing.sm, left: layout.screenMargin },
          backStyle,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={8}
          onPress={onBack}
          style={iconShadow(colors.mediaShadow)}
        >
          <Icon name="chevronLeft" size={BACK_ICON_SIZE} color={colors.mediaText} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

type ShokViewerFeedProps = {
  tiles: ShokTile[];
  /** 처음 볼 글의 순서. 목록을 그릴 때 한 번만 쓴다 */
  startIndex: number;
  /** 이어 보기가 사람에게 보이는지(useShokVisible). 보일 때만 지금 글을 재생한다 */
  visible: boolean;
  myUserId: number | null;
  /** 끝에 가까워지면 부른다. 없으면 더 받지 않는다 */
  loadMore?: () => void;
  loadingMore: boolean;
};

/** 위아래로 한 장씩 넘기는 목록. 처음 위치(startIndex)를 알고 나서 그린다 */
function ShokViewerFeed({
  tiles,
  startIndex,
  visible,
  myUserId,
  loadMore,
  loadingMore,
}: ShokViewerFeedProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const actions = useShokItemActions();
  const { size, onLayout, activeIndex, onViewableItemsChanged, getItemLayout, dotsTop } =
    useShokPaging(startIndex);
  useRecordShokView(tiles[activeIndex]?.postId);

  return (
    <View testID="shok-viewer-body" style={styles.screen} onLayout={onLayout}>
      {/* 글 한 장의 높이를 목록이 차지한 높이로 정하므로, 크기를 안 뒤에 그린다 */}
      {size.height === 0 ? null : (
        <FlatList<ShokTile>
          testID="shok-viewer-list"
          data={tiles}
          keyExtractor={(tile) => String(tile.postId)}
          renderItem={({ item, index }) => (
            <ShokViewerPage
              tile={item}
              width={size.width}
              height={size.height}
              active={visible && index === activeIndex}
              preload={Math.abs(index - activeIndex) <= 1}
              myUserId={myUserId}
              dotsTop={dotsTop}
              topInset={insets.top}
              bottomInset={insets.bottom}
              {...actions}
            />
          )}
          extraData={`${activeIndex}-${visible}`}
          initialScrollIndex={startIndex}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          getItemLayout={getItemLayout}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={SHOK_VIEWABILITY}
          onEndReached={loadMore}
          // 남은 글이 두 장쯤일 때 다음 페이지를 부른다
          onEndReachedThreshold={2}
        />
      )}
      {/* 목록 끝에 붙이면 글 높이의 배수가 깨져 마지막 글이 한 장에 맞게 멈추지 않는다. 위에 겹쳐 보인다 */}
      {loadingMore ? (
        <ActivityIndicator
          testID="shok-viewer-next-page"
          style={[styles.nextPage, { bottom: 16 + insets.bottom }]}
          color={colors.mediaText}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

/** 페이지 사이에 새 글이 끼면 같은 칸이 두 번 올 수 있다. 같은 key가 두 번 나오면 목록이 깨진다 */
function uniqueByPostId(tiles: ShokTile[]) {
  const seen = new Set<number>();
  return tiles.filter((tile) => (seen.has(tile.postId) ? false : (seen.add(tile.postId), true)));
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  back: { position: 'absolute' },
  nextPage: { position: 'absolute', left: 0, right: 0 },
});
