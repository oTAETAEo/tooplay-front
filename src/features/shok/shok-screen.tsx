import { router, useIsFocused, useNavigation, usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  type FlatListProps,
  type LayoutChangeEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { EmptyView, ErrorView, Icon, LoadingView, useToast } from '@/shared/ui';

import { SHOK_CONTROL_SIZE } from './components/shok-actions';
import { ShokItem } from './components/shok-item';
import { useShokFeed, useToggleFollow, useToggleShokLike } from './queries';
import type { ShokPost } from './types';
import { useAppActive } from './use-app-active';

/** 글을 한 번 연 뒤 다시 열기를 받지 않는 시간(ms). 연타로 같은 화면이 여러 장 쌓이지 않게 한다 */
const OPEN_LOCK_MS = 1000;
/**
 * 시안(shok-mockup.png, 2.5배)에서 소리 버튼 원의 위쪽은 상태 표시줄 아래 약 5pt다
 * (원 위쪽 122px ÷ 2.5 = 49, 시안 기기의 상태 표시줄 약 44)
 */
const CONTROL_TOP_GAP = 5;
/** 시안 소리 버튼 오른쪽 여백 147px ÷ 2.5 ≈ 59. 오른쪽 버튼 줄(16)보다 안쪽이다(검색 버튼을 뺀 자리) */
const MUTE_RIGHT = 16;
/** 댓글 시트 경로. 시트는 쇽 위에 반쯤 겹쳐 떠서, 열려 있어도 뒤의 쇽은 보인다 */
const COMMENTS_SHEET_PATH = /^\/post\/[^/]+\/comments$/;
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
  const navigation = useNavigation();

  // 어두운 미디어 위라 쇽이 보일 때만 상태 표시줄 글자를 흰색으로 한다.
  // iOS는 화면마다 상태 표시줄을 정하는 방식(UIViewControllerBasedStatusBarAppearance)이라 expo-status-bar가 듣지 않는다.
  // 탭들을 담은 루트 Stack 화면((tabs))의 statusBarStyle 옵션을 바꾼다.
  useEffect(() => {
    navigation.getParent()?.setOptions({ statusBarStyle: visible ? 'light' : 'auto' });
  }, [navigation, visible]);
  const feed = useShokFeed();
  const showMutationError = (error: unknown) => toast.show(getErrorMessage(error));
  const toggleLike = useToggleShokLike({ onError: showMutationError });
  const toggleFollow = useToggleFollow({ onError: showMutationError });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [activeIndex, setActiveIndex] = useState(0);
  // 시안처럼 처음에는 소리를 끈 채로 재생한다
  const [muted, setMuted] = useState(true);
  const lastOpenAt = useRef(-Infinity);

  const posts = uniqueById(feed.data?.pages.flatMap((page) => page.activitySimples) ?? []);
  const controlTop = insets.top + CONTROL_TOP_GAP;

  // FlatList는 이 콜백이 바뀌면 에러를 낸다. 한 번만 만든다.
  const onViewableItemsChanged = useCallback<ViewableItemsChanged>(({ viewableItems }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);

  const openPost = (postId: number) => {
    const now = Date.now();
    if (now - lastOpenAt.current < OPEN_LOCK_MS) return;
    lastOpenAt.current = now;
    router.push({ pathname: '/post/[postId]', params: { postId: String(postId) } });
  };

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
            muted={muted}
            canFollow={item.social != null && item.author?.userId !== myUserId}
            dotsTop={controlTop + SHOK_CONTROL_SIZE / 2}
            onToggleLike={(postId, liked) => toggleLike.mutate({ postId, liked })}
            onToggleFollow={(userId, following) => toggleFollow.mutate({ userId, following })}
            onOpen={openPost}
          />
        )}
        extraData={`${activeIndex}-${visible}-${muted}`}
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
            progressViewOffset={controlTop}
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
      {posts.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(muted ? 'shok.unmute' : 'shok.mute')}
          onPress={() => setMuted((value) => !value)}
          hitSlop={8}
          style={[
            styles.mute,
            { top: controlTop, right: MUTE_RIGHT, backgroundColor: colors.mediaControl },
          ]}
        >
          <Icon name={muted ? 'noSound' : 'volumeUp'} size={22} color={colors.textInverse} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  state: { flex: 1 },
  nextPage: { position: 'absolute', left: 0, right: 0, bottom: 16 },
  mute: {
    position: 'absolute',
    width: SHOK_CONTROL_SIZE,
    height: SHOK_CONTROL_SIZE,
    borderRadius: SHOK_CONTROL_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/**
 * 쇽이 사람에게 보이는지. 쇽 탭이 맨 위에 있거나, 쇽 위에 댓글 시트만 반쯤 겹쳐 있을 때 true다.
 * 다른 탭, 글 상세가 덮거나 앱이 백그라운드에 있으면 false
 */
function useShokVisible() {
  const focused = useIsFocused();
  const pathname = usePathname();
  const appActive = useAppActive();
  const overSheet = COMMENTS_SHEET_PATH.test(pathname);
  // 쇽이 보이던 중에 댓글 시트가 열렸는지. 다른 탭에서 연 시트 뒤에서는 재생하지 않는다.
  const [coveredBySheet, setCoveredBySheet] = useState(false);
  const [wasFocused, setWasFocused] = useState(focused);
  if (wasFocused !== focused) {
    setWasFocused(focused);
    setCoveredBySheet(!focused && overSheet);
  }
  return appActive && (focused || (coveredBySheet && overSheet));
}

/**
 * 서버가 최근, 팔로우, 무작위 글을 매번 섞어 페이지마다 다시 고른다. 다음 페이지에 같은 글이 또 올 수 있다.
 * 같은 key가 두 번 나오면 목록이 깨지니 먼저 온 것만 남긴다.
 */
function uniqueById(posts: ShokPost[]) {
  const seen = new Set<number>();
  return posts.filter((post) => (seen.has(post.id) ? false : (seen.add(post.id), true)));
}
