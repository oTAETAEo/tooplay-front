import { useIsFocused } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  RefreshControl,
  StyleSheet,
  View,
  useWindowDimensions,
  type FlatListProps,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTogglePostLike } from '@/shared/entities/post';
import { getErrorMessage } from '@/shared/i18n';
import { useOpenPost } from '@/shared/lib/post-routes';
import { openProfile } from '@/shared/lib/profile-routes';
import { uniqueById } from '@/shared/lib/unique';
import { useAppActive } from '@/shared/lib/use-app-active';
import { useTheme } from '@/shared/theme';
import { EmptyView, ErrorView, LoadingView, useToast } from '@/shared/ui';

import { HOME_HEADER_HEIGHT, HomeHeader } from './components/home-header';
import { PostItem } from './components/post-item';
import { useHomeFeed } from './queries';
import type { HomePost } from './types';
import { useCollapsingHeader } from './use-collapsing-header';

/**
 * 홈 피드(docs/superpowers/specs/2026-12-11-home-feed-and-tab-bar-design.md).
 * 인스타그램처럼 글을 위에서 아래로 쌓고, 끝에 닿으면 다음 페이지를, 당기면 새로 불러온다.
 * 헤더는 목록 위에 겹쳐 두고, 아래로 스크롤하면 숨었다가 위로 올리면 바로 나타난다.
 * 동영상은 인스타그램 피드처럼 가장 잘 보이는 글의 것만 소리 없이 재생한다(ADR-0013).
 */

/** 글이 이만큼(%) 보여야 재생할 글로 본다 */
const VIEWABILITY = { itemVisiblePercentThreshold: 60 };

type ViewableItemsChanged = NonNullable<FlatListProps<HomePost>['onViewableItemsChanged']>;

export function HomeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const header = useCollapsingHeader(HOME_HEADER_HEIGHT);
  const feed = useHomeFeed();
  const toggleLike = useTogglePostLike({ onError: (error) => toast.show(getErrorMessage(error)) });
  const openPost = useOpenPost();
  // 홈 탭이 맨 위에 있고 앱이 앞에 있을 때만 재생한다. 글 상세, 다른 탭, 시트가 덮으면 멈춘다
  const focused = useIsFocused();
  const appActive = useAppActive();
  const visible = focused && appActive;
  const [activeIndex, setActiveIndex] = useState(0);
  // 인스타그램처럼 소리는 꺼진 채 시작하고, 한 번 켜면 피드의 다른 영상도 소리를 켠 채 재생한다
  const [muted, setMuted] = useState(true);
  const toggleMuted = useCallback(() => setMuted((value) => !value), []);

  // FlatList는 이 콜백이 바뀌면 에러를 낸다. 한 번만 만든다.
  const onViewableItemsChanged = useCallback<ViewableItemsChanged>(({ viewableItems }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }, []);

  const posts = uniqueById(feed.data?.pages.flatMap((page) => page.activitySimples) ?? []);

  // 이미 글이 보이는 상태에서 실패하면 목록은 두고 토스트로만 알린다.
  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const body = () => {
    if (feed.isPending)
      return (
        <View style={styles.state}>
          <LoadingView />
        </View>
      );
    // 다음 페이지나 새로고침이 실패해도 isError가 된다. 글이 하나도 없을 때만 에러 화면을 보인다.
    if (feed.isError && !feed.data)
      return (
        <View style={styles.state}>
          <ErrorView error={feed.error} onRetry={() => feed.refetch()} />
        </View>
      );
    return (
      <Animated.FlatList<HomePost>
        testID="home-feed"
        data={posts}
        keyExtractor={(post) => String(post.id)}
        renderItem={({ item, index }) => (
          <PostItem
            post={item}
            width={width}
            onToggleLike={(postId, liked) => toggleLike.mutate({ postId, liked })}
            onOpen={openPost}
            onAuthorPress={openProfile}
            active={visible && index === activeIndex}
            preload={Math.abs(index - activeIndex) <= 1}
            muted={muted}
            onToggleMuted={toggleMuted}
          />
        )}
        extraData={`${activeIndex}-${visible}-${muted}`}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY}
        ListEmptyComponent={<EmptyView title={t('home.emptyTitle')} />}
        ListFooterComponent={
          feed.isFetchingNextPage ? (
            <ActivityIndicator style={styles.footer} color={colors.accent} />
          ) : undefined
        }
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
        )}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) feed.fetchNextPage().then(showError);
        }}
        onEndReachedThreshold={0.5}
        onScroll={header.onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={feed.isRefetching && !feed.isFetchingNextPage}
            onRefresh={() => {
              feed.refetch().then(showError);
            }}
            tintColor={colors.accent}
            // 당겼을 때 도는 표시가 헤더 뒤에 숨지 않게 헤더 아래에 띄운다
            progressViewOffset={HOME_HEADER_HEIGHT}
          />
        }
        contentContainerStyle={styles.list}
      />
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.surface }]}>
      {/* 숨은 헤더가 상태 표시줄 쪽으로 비치지 않게 잘라 낸다 */}
      <View style={styles.body}>
        {body()}
        <Animated.View style={[styles.header, { transform: [{ translateY: header.translateY }] }]}>
          <HomeHeader />
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1, overflow: 'hidden' },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  list: { paddingTop: HOME_HEADER_HEIGHT, flexGrow: 1 },
  state: { flex: 1, paddingTop: HOME_HEADER_HEIGHT },
  separator: { height: StyleSheet.hairlineWidth },
  footer: { paddingVertical: 16 },
});
