import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@/shared/api/client';
import { getErrorMessage } from '@/shared/i18n';
import { getMapboxConfig } from '@/shared/lib/mapbox';
import { openPostComments, openPostMenu } from '@/shared/lib/post-routes';
import { openProfile } from '@/shared/lib/profile-routes';
import { useAppActive } from '@/shared/lib/use-app-active';
import { useLeaveWhenPostRemoved } from '@/shared/lib/use-leave-when-post-removed';
import { layout, useTheme } from '@/shared/theme';
import {
  AppText,
  ErrorView,
  Icon,
  LoadingView,
  PostActionBar,
  PostAuthorRow,
  useToast,
} from '@/shared/ui';

import { pickChannels } from './chart-data';
import { ActivityChips } from './components/activity-chips';
import { ChannelChart } from './components/channel-chart';
import { hasHero, PostHero } from './components/post-hero';
import { StatGrid } from './components/stat-grid';
import { useRecordView, usePostDetail, useToggleDetailLike } from './queries';
import type { PostDetail } from './types';
import { useAfterTransition, useStaggeredCount } from './use-deferred-render';
import { ChartCursorProvider } from './chart-cursor';

/** 맨 위 지도·사진 영역의 세로 ÷ 가로. 인스타그램 세로 사진처럼 4:5로 정사각형보다 크게 보여 준다 */
const HERO_RATIO = 1.25;
/** 뒤로 가기 원형 버튼 지름(pt) */
const BACK_SIZE = 40;
const BACK_TOP_GAP = 8;
/**
 * 작성자 줄 위(지도·사진 아래 끝)와 아래(제목) 간격(pt). 작성자 줄의 위아래 여백(10)에 더해지니
 * 지도에서 프로필 사진까지, 작성자 줄에서 제목까지가 같은 거리가 된다
 */
const HEADER_GAP = 6;

type PostDetailScreenProps = {
  postId: number;
  /** 좋아요가 바뀔 때(실패해서 되돌릴 때도) 부른다. 피드 캐시는 라우트 파일이 이어 준다 */
  onLikedChange?: (postId: number, liked: boolean) => void;
  /**
   * 상세 API가 지도를 주지 않을 때 대신 그릴 경로. 서버는 자세한 경로가 없는 옛 글에 상세 지도를 비워 주지만,
   * 피드에는 같은 글의 경로가 있다. 피드 캐시는 라우트 파일이 꺼내 준다
   */
  fallbackMap?: PostDetail['map'];
  /** 글이 다 들어온 뒤 그 위에 댓글 시트를 한 번 띄운다(댓글 알림으로 열 때) */
  openComments?: boolean;
  onBack: () => void;
};

/**
 * 글 상세(docs/superpowers/specs/2026-12-12-post-detail-screen-design.md).
 * 맨 위 지도/사진이 상태 표시줄 아래까지 올라가고, 뒤로 가기 버튼은 그 위에 떠 있다.
 */
export function PostDetailScreen({
  postId,
  onLikedChange,
  fallbackMap = null,
  openComments = false,
  onBack,
}: PostDetailScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const [pastHero, setPastHero] = useState(false);
  const focused = useIsFocused();
  const appActive = useAppActive();
  // 지도를 두 손가락으로 확대하거나 끄는 동안 화면이 같이 위아래로 움직이지 않게 스크롤을 멈춘다
  const [mapTouching, setMapTouching] = useState(false);
  const handleMapTouching = useCallback((touching: boolean) => setMapTouching(touching), []);
  // 그래프를 끌어 값을 보는 동안에도 화면이 위아래로 움직이지 않게 한다
  const [chartScrubbing, setChartScrubbing] = useState(false);
  const handleChartScrubbing = useCallback(
    (scrubbing: boolean) => setChartScrubbing(scrubbing),
    [],
  );

  const detail = usePostDetail(postId);
  useRecordView(postId);
  // 메뉴 시트에서 이 글을 아카이브하거나 지우면 시트가 닫힌 뒤 이 화면도 닫는다
  useLeaveWhenPostRemoved(postId, onBack);
  const toggleLike = useToggleDetailLike({
    onError: (error) => toast.show(getErrorMessage(error)),
    onLikedChange,
  });

  // 머리 줄이 없는 화면이라 불러오는 중이나 에러 화면에도 뒤로 가기 버튼을 겹쳐 둔다
  const backButton = (
    <View
      pointerEvents="box-none"
      style={[styles.backWrap, { top: insets.top + BACK_TOP_GAP, left: layout.screenMargin }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        onPress={onBack}
        hitSlop={8}
        style={styles.back}
      >
        <View
          testID="back-button-bg"
          style={[
            StyleSheet.absoluteFill,
            styles.backBg,
            {
              backgroundColor: colors.floatingControl,
              borderColor: colors.border,
              shadowColor: colors.shadow,
            },
          ]}
        />
        <Icon name="chevronLeft" size={28} color={colors.text} />
      </Pressable>
    </View>
  );
  const withBack = (content: ReactNode) => (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      {content}
      {backButton}
    </View>
  );

  const received = detail.data;
  const post =
    received && !received.map?.encoded_polyline && fallbackMap
      ? { ...received, map: fallbackMap }
      : received;
  // 그래프는 무거워(개발 빌드에서 다섯 개에 1초 넘게) 첫 그리기에 넣으면 화면이 늦게 넘어간다.
  // 화면이 다 들어온 뒤 한 프레임에 하나씩 그린다
  const channels = post ? pickChannels(post) : [];
  const authorId = post?.author?.id;
  const transitionDone = useAfterTransition();
  const chartCount = useStaggeredCount(channels.length, transitionDone);

  // 댓글 알림으로 열었으면 화면이 다 들어오고 글을 받은 뒤 댓글 시트를 한 번 띄운다.
  // 넘어가는 중에 시트를 쌓으면 두 화면 전환이 겹친다. 글쓴이는 받은 글에서 넘긴다(내 글이면 지우기 권한)
  const commentsOpened = useRef(false);
  const loadedPostId = post?.id;
  const authorName = post?.author?.nickname;
  useEffect(() => {
    if (!openComments || commentsOpened.current || !transitionDone || loadedPostId == null) return;
    commentsOpened.current = true;
    openPostComments({ postId: loadedPostId, authorId, authorName });
  }, [openComments, transitionDone, loadedPostId, authorId, authorName]);

  if (detail.isPending) return withBack(<LoadingView />);
  // 이미 받은 글이 있으면 백그라운드 새로고침이 실패해도 화면을 그대로 둔다. 글이 없을 때만 에러 화면이다
  if (!post) {
    // 없는 글(POST_001)이거나 글이 비어 오면 다시 시도해도 같다. 뒤로 가게 한다
    const missing =
      !detail.isError || (detail.error instanceof ApiError && detail.error.code === 'POST_001');
    return missing ? (
      <ErrorView
        error={new ApiError(404, 'POST_001', 'post not found')}
        actionLabel={t('common.back')}
        onRetry={onBack}
      />
    ) : (
      withBack(<ErrorView error={detail.error} onRetry={() => detail.refetch()} />)
    );
  }

  const showHero = hasHero(post, getMapboxConfig());
  const chartWidth = width - 2 * layout.screenMargin;
  const deviceName = post.device?.name ?? post.dataSource?.deviceName ?? null;

  const heroHeight = Math.round(width * HERO_RATIO);
  // 맨 위 영역의 아래 끝이 상태 표시줄에 닿는 스크롤 위치.
  // 영역이 없으면 첫 칸부터 글자가 상태 표시줄 밑으로 지나가니 처음부터 띠를 깐다
  const stripAt = showHero ? heroHeight - insets.top : 0;
  const stripVisible = !showHero || pastHero;
  // 글 상세가 맨 위에 있고(댓글 시트나 다른 화면이 덮지 않고) 맨 위 영역이 보일 때만 동영상을 재생한다
  const videoActive = focused && appActive && !pastHero;
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > stripAt;
    if (next !== pastHero) setPastHero(next);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <ScrollView
        testID="detail-scroll"
        onScroll={handleScroll}
        scrollEventThrottle={16}
        scrollEnabled={!mapTouching && !chartScrubbing}
        contentContainerStyle={styles.content}
        // 맨 위 영역이 상태 표시줄 밑까지 올라가야 하니 자동 여백을 끈다
        contentInsetAdjustmentBehavior="never"
      >
        {/* 작성자 줄 위(지도·사진)와 아래(제목)는 다른 덩어리 사이(20)보다 좁게, 같은 간격으로 둔다 */}
        <View>
          <View style={showHero ? styles.heroTop : styles.top}>
            {showHero ? (
              <PostHero
                map={post.map}
                images={post.images}
                width={width}
                height={heroHeight}
                onMapTouchingChange={handleMapTouching}
                videoActive={videoActive}
              />
            ) : (
              <View
                testID="hero-spacer"
                style={{ height: insets.top + BACK_SIZE + 2 * BACK_TOP_GAP }}
              />
            )}
            <PostAuthorRow
              imageUrl={post.author?.profile_image_url}
              nickname={post.author?.nickname}
              createdAt={post.created_at}
              address={post.location}
              onAuthorPress={authorId != null ? () => openProfile(authorId) : undefined}
              onMorePress={() => openPostMenu({ postId, authorId })}
            />
          </View>
          {post.title || post.content ? (
            <View style={[styles.texts, styles.afterHeader]}>
              {post.title ? <AppText variant="l">{post.title}</AppText> : null}
              {post.content ? <AppText variant="s">{post.content}</AppText> : null}
            </View>
          ) : null}
        </View>
        <PostActionBar
          liked={post.social?.isLiked ?? false}
          likeCount={post.social?.likeCount ?? 0}
          commentCount={post.social?.commentCount ?? 0}
          shareUrl={post.social?.url}
          onToggleLike={(liked) => toggleLike.mutate({ postId: post.id, liked })}
          onOpenComments={() =>
            openPostComments({
              postId: post.id,
              authorId: post.author?.id,
              authorName: post.author?.nickname,
            })
          }
        />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <StatGrid stats={post.stats} />
        <ActivityChips type={post.type} deviceName={deviceName} />
        <ChartCursorProvider>
          {channels.slice(0, chartCount).map(({ key, channel }) => (
            <View key={key} style={styles.chart}>
              <View style={[styles.chartDivider, { backgroundColor: colors.border }]} />
              <ChannelChart
                channelKey={key}
                channel={channel}
                width={chartWidth}
                onScrubbingChange={handleChartScrubbing}
              />
            </View>
          ))}
        </ChartCursorProvider>
      </ScrollView>
      {stripVisible && (
        <View
          testID="status-strip"
          pointerEvents="none"
          style={[styles.statusStrip, { height: insets.top, backgroundColor: colors.surface }]}
        />
      )}
      {backButton}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // 덩어리 사이 기본 간격. 선과 그래프 앞뒤는 아래 여백으로 더 띄운다
  content: { paddingBottom: 40, gap: 20 },
  // 맨 위 영역이 없을 때는 뒤로 가기 자리와 작성자 줄 사이를 다른 덩어리처럼 띄운다
  top: { gap: 20 },
  heroTop: { gap: HEADER_GAP },
  afterHeader: { marginTop: HEADER_GAP },
  texts: { paddingHorizontal: layout.screenMargin, gap: 8 },
  chart: { paddingHorizontal: layout.screenMargin, marginTop: 8 },
  // 상자 테두리 대신 가는 선 하나로 덩어리를 나눈다
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: layout.screenMargin,
    marginVertical: 4,
  },
  chartDivider: { height: StyleSheet.hairlineWidth, marginBottom: 24 },
  statusStrip: { position: 'absolute', top: 0, left: 0, right: 0 },
  backWrap: { position: 'absolute' },
  back: {
    width: BACK_SIZE,
    height: BACK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 지도 위에서도 보이게 반투명 배경 판을 깐다(아이콘은 흐려지지 않게 따로 둔다).
  // 흰 본문 위로 스크롤돼도 버튼으로 보이게 옅은 테두리와 그림자를 준다
  backBg: {
    borderRadius: BACK_SIZE / 2,
    opacity: 0.85,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
});
