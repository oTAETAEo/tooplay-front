import { router } from 'expo-router';
import { useState } from 'react';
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
import { layout, useTheme } from '@/shared/theme';
import { AppText, ErrorView, Icon, LoadingView, useToast } from '@/shared/ui';

import { pickChannels } from './chart-data';
import { ActivityChips } from './components/activity-chips';
import { ChannelChart } from './components/channel-chart';
import { DetailHeader } from './components/detail-header';
import { hasHero, PostHero } from './components/post-hero';
import { SocialBox } from './components/social-box';
import { StatGrid } from './components/stat-grid';
import { useRecordView, usePostDetail, useToggleDetailLike } from './queries';

/** 뒤로 가기 원형 버튼 지름(pt) */
const BACK_SIZE = 40;
const BACK_TOP_GAP = 8;

type PostDetailScreenProps = {
  postId: number;
  /** 좋아요가 바뀔 때(실패해서 되돌릴 때도) 부른다. 피드 캐시는 라우트 파일이 이어 준다 */
  onLikedChange?: (postId: number, liked: boolean) => void;
  onBack: () => void;
};

/**
 * 글 상세(docs/superpowers/specs/2026-12-12-post-detail-screen-design.md).
 * 맨 위 지도/사진이 상태 표시줄 아래까지 올라가고, 뒤로 가기 버튼은 그 위에 떠 있다.
 */
export function PostDetailScreen({ postId, onLikedChange, onBack }: PostDetailScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const [pastHero, setPastHero] = useState(false);

  const detail = usePostDetail(postId);
  useRecordView(postId);
  const toggleLike = useToggleDetailLike({
    onError: (error) => toast.show(getErrorMessage(error)),
    onLikedChange,
  });

  if (detail.isPending) return <LoadingView />;
  const post = detail.data;
  // 이미 받은 글이 있으면 백그라운드 새로고침이 실패해도 화면을 그대로 둔다. 글이 없을 때만 에러 화면이다
  if (!post) {
    // 없는 글(POST_001)이거나 글이 비어 오면 다시 시도해도 같다. 뒤로 가게 한다
    const missing =
      !detail.isError || (detail.error instanceof ApiError && detail.error.code === 'POST_001');
    return missing ? (
      <ErrorView
        error={new ApiError(404, 'POST_001', 'post not found')}
        actionLabel={t('postDetail.back')}
        onRetry={onBack}
      />
    ) : (
      <ErrorView error={detail.error} onRetry={() => detail.refetch()} />
    );
  }

  const showHero = hasHero(post, getMapboxConfig());
  const chartWidth = width - 2 * layout.screenMargin;
  const deviceName = post.device?.name ?? post.dataSource?.deviceName ?? null;

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    // 맨 위 영역(정사각형)을 지나면 상태 표시줄 뒤에 배경 띠를 깐다
    const next = event.nativeEvent.contentOffset.y > width;
    if (next !== pastHero) setPastHero(next);
  };

  const backButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('postDetail.back')}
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
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.shadow,
          },
        ]}
      />
      <Icon name="chevronLeft" size={28} color={colors.text} />
    </Pressable>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <ScrollView
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        // 맨 위 영역이 상태 표시줄 밑까지 올라가야 하니 자동 여백을 끈다
        contentInsetAdjustmentBehavior="never"
      >
        {showHero ? (
          <PostHero map={post.map} images={post.images} size={width} />
        ) : (
          <View style={{ height: insets.top + BACK_SIZE + 2 * BACK_TOP_GAP }} />
        )}
        <DetailHeader post={post} />
        {post.title || post.content ? (
          <View style={styles.texts}>
            {post.title ? <AppText variant="l">{post.title}</AppText> : null}
            {post.content ? <AppText variant="s">{post.content}</AppText> : null}
          </View>
        ) : null}
        <SocialBox
          post={post}
          onToggleLike={(liked) => toggleLike.mutate({ postId: post.id, liked })}
          onOpenComments={() =>
            router.push({
              pathname: '/post/[postId]/comments',
              params: {
                postId: String(post.id),
                authorId: String(post.author?.id ?? ''),
                authorName: post.author?.nickname ?? '',
              },
            })
          }
        />
        <StatGrid stats={post.stats} />
        <ActivityChips type={post.type} deviceName={deviceName} />
        {pickChannels(post).map(({ key, channel }) => (
          <View key={key} style={styles.chart}>
            <ChannelChart channelKey={key} channel={channel} width={chartWidth} />
          </View>
        ))}
      </ScrollView>
      {pastHero && (
        <View
          pointerEvents="none"
          style={[styles.statusStrip, { height: insets.top, backgroundColor: colors.surface }]}
        />
      )}
      <View
        pointerEvents="box-none"
        style={[styles.backWrap, { top: insets.top + BACK_TOP_GAP, left: layout.screenMargin }]}
      >
        {backButton}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingBottom: 32, gap: 16 },
  texts: { paddingHorizontal: layout.screenMargin, gap: 8 },
  chart: { paddingHorizontal: layout.screenMargin },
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
