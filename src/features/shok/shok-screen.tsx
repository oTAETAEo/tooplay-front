import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
  type FlatListProps,
  type LayoutChangeEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { useOpenPost } from '@/shared/lib/post-routes';
import { openProfile } from '@/shared/lib/profile-routes';
import { uniqueById } from '@/shared/lib/unique';
import { useTheme } from '@/shared/theme';
import { EmptyView, ErrorView, LoadingView, useToast } from '@/shared/ui';

import { ShokItem } from './components/shok-item';
import { useShokFeed, useToggleFollow, useToggleShokLike } from './queries';
import type { ShokPost } from './types';
import { useLightStatusBar, useShokVisible } from './use-shok-visible';

/** 미디어가 여러 장일 때 장 위치 점을 상태 표시줄 아래 이만큼 띄운다 */
const DOTS_TOP_GAP = 12;
/** 화면에 반쯤 넘게 보이는 글을 지금 글로 본다 */
const VIEWABILITY = { itemVisiblePercentThreshold: 60 };

type ViewableItemsChanged = NonNullable<FlatListProps<ShokPost>['onViewableItemsChanged']>;

type ShokScreenProps = {
  /** 내 사용자 id. 내 글에는 팔로우 버튼을 보이지 않는다 */
  myUserId: number | null;
};

/**
 * 쇽 탭(docs/superpowers/specs/2026-12-12-shok-feed-design.md).
 * 글 하나가 탭 바 위 공간 전체를 차지하고 위아래로 한 장씩 넘긴다. 보이는 글의 동영상만 재생한다.
 */
export function ShokScreen({ myUserId }: ShokScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const visible = useShokVisible();
  useLightStatusBar(visible);
  const feed = useShokFeed();
  const showMutationError = (error: unknown) => toast.show(getErrorMessage(error));
  const toggleLike = useToggleShokLike({ onError: showMutationError });
  const toggleFollow = useToggleFollow({ onError: showMutationError });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [activeIndex, setActiveIndex] = useState(0);

  // 서버가 최근, 팔로우, 무작위 글을 매번 섞어 페이지마다 다시 고른다. 다음 페이지에 같은 글이 또 올 수 있다
  const posts = uniqueById(feed.data?.pages.flatMap((page) => page.activitySimples) ?? []);
  const dotsTop = insets.top + DOTS_TOP_GAP;

  // FlatList는 이 콜백이 바뀌면 에러를 낸다. 한 번만 만든다.
  const onViewableItemsChanged = useCallback<ViewableItemsChanged>(({ viewableItems }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);

  const openPost = useOpenPost();

  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const body = () => {
    if (feed.isPending)
      return (
        <View style={[styles.state, { backgroundColor: colors.surface }]}>
          <LoadingView />
        </View>
      );
    if (feed.isError && !feed.data)
      return (
        <View style={[styles.state, { backgroundColor: colors.surface }]}>
          <ErrorView error={feed.error} onRetry={() => feed.refetch()} />
        </View>
      );
    if (posts.length === 0)
      return (
        <View style={[styles.state, { backgroundColor: colors.surface }]}>
          <EmptyView title={t('shok.emptyTitle')} />
        </View>
      );
    // 글 한 장의 높이를 목록이 차지한 높이로 정하므로, 크기를 안 뒤에 그린다
    if (size.height === 0) return null;
    return (
      <FlatList<ShokPost>
        testID="shok-feed"
        data={posts}
        keyExtractor={(post) => String(post.id)}
        renderItem={({ item, index }) => (
          <ShokItem
            post={item}
            width={size.width}
            height={size.height}
            active={visible && index === activeIndex}
            preload={Math.abs(index - activeIndex) <= 1}
            canFollow={item.social != null && item.author?.userId !== myUserId}
            dotsTop={dotsTop}
            onToggleLike={(postId, liked) => toggleLike.mutate({ postId, liked })}
            onToggleFollow={(userId, following) => toggleFollow.mutate({ userId, following })}
            onOpen={openPost}
            onAuthorPress={openProfile}
          />
        )}
        extraData={`${activeIndex}-${visible}`}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        getItemLayout={(_, index) => ({
          length: size.height,
          offset: size.height * index,
          index,
        })}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) feed.fetchNextPage().then(showError);
        }}
        // 남은 글이 두 장쯤일 때 다음 페이지를 부른다
        onEndReachedThreshold={2}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching && !feed.isFetchingNextPage}
            onRefresh={() => {
              setActiveIndex(0);
              feed.refetch().then(showError);
            }}
            tintColor={colors.textInverse}
            progressViewOffset={insets.top}
          />
        }
      />
    );
  };

  return (
    <View
      testID="shok-screen"
      style={[styles.screen, { backgroundColor: colors.mediaBackground }]}
      onLayout={onLayout}
    >
      {body()}
      {/* 목록 끝에 붙이면 글 높이의 배수가 깨져 마지막 글이 한 장에 맞게 멈추지 않는다. 위에 겹쳐 보인다 */}
      {feed.isFetchingNextPage ? (
        <ActivityIndicator
          testID="shok-next-page"
          style={styles.nextPage}
          color={colors.textInverse}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  state: { flex: 1 },
  nextPage: { position: 'absolute', left: 0, right: 0, bottom: 16 },
});
