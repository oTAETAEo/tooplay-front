import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { uniqueById } from '@/shared/lib/unique';
import { useSkeletonTiming } from '@/shared/lib/use-skeleton-timing';
import { useTheme } from '@/shared/theme';
import { EmptyView, ErrorView, useToast } from '@/shared/ui';

import { ShokItem } from './components/shok-item';
import { ShokSkeleton } from './components/shok-skeleton';
import { useShokFeed } from './queries';
import type { ShokPost } from './types';
import { useShokItemActions } from './use-shok-item-actions';
import { SHOK_VIEWABILITY, useShokPaging } from './use-shok-paging';
import { useLightStatusBar, useShokVisible } from './use-shok-visible';

/** 글이 처음 나타날 때 페이드인. 뼈대가 사라지는 페이드(SKELETON_FADE_MS)보다 살짝 길게 두어 겹쳐 바뀐다 */
const FEED_FADE_IN_MS = 250;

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
  const loadingPhase = useSkeletonTiming(feed.isPending);
  const actions = useShokItemActions();
  const {
    size,
    onLayout,
    activeIndex,
    setActiveIndex,
    onViewableItemsChanged,
    getItemLayout,
    dotsTop,
  } = useShokPaging();

  // 서버가 최근, 팔로우, 무작위 글을 매번 섞어 페이지마다 다시 고른다. 다음 페이지에 같은 글이 또 올 수 있다
  const posts = uniqueById(feed.data?.pages.flatMap((page) => page.activitySimples) ?? []);

  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const body = () => {
    // 처음 불러오는 동안: 잠깐은 검은 바탕 그대로, 길어지면 글 배치를 닮은 뼈대(docs/superpowers/specs/2026-12-13-shok-skeleton-design.md)
    if (loadingPhase === 'blank') return null;
    if (loadingPhase === 'skeleton') return <ShokSkeleton key="skeleton" />;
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
      // 뼈대가 사라지는 동안 글이 페이드인으로 겹쳐 나온다
      <Animated.View key="feed" style={styles.feed} entering={FadeIn.duration(FEED_FADE_IN_MS)}>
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
              topInset={insets.top}
              {...actions}
            />
          )}
          extraData={`${activeIndex}-${visible}`}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          getItemLayout={getItemLayout}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={SHOK_VIEWABILITY}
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
              tintColor={colors.mediaText}
              progressViewOffset={insets.top}
            />
          }
        />
      </Animated.View>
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
          color={colors.mediaText}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  state: { flex: 1 },
  feed: { flex: 1 },
  nextPage: { position: 'absolute', left: 0, right: 0, bottom: 16 },
});
