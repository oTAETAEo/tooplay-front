import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { openPostComments, openPostMenu } from '@/shared/lib/post-routes';
import { layout } from '@/shared/theme';
import { PostActionBar, PostAuthorRow, WorkoutStats } from '@/shared/ui';

import type { HomePost } from '../types';
import { MediaCarousel } from './media-carousel';
import { PostText } from './post-text';

type PostItemProps = {
  post: HomePost;
  /** 화면 가로. 사진과 지도는 이 크기의 정사각형이다 */
  width: number;
  onToggleLike: (postId: number, liked: boolean) => void;
  /** 사진, 지도, 본문, 기록 줄을 누르면 글 상세를 연다 */
  onOpen: (postId: number) => void;
  /** 작성자(사진, 닉네임)를 누르면 그 회원 id로 부른다. 작성자를 모르면 누를 수 없다 */
  onAuthorPress?: (userId: number) => void;
  /** 화면에 가장 잘 보이는 글이고 홈 탭이 보일 때 true. 이때 동영상을 재생한다 */
  active?: boolean;
  /** 지금 글이나 바로 앞뒤 글이면 true. 이때만 동영상 플레이어를 만든다 */
  preload?: boolean;
  /** 피드 전체가 함께 쓰는 소리 꺼짐 상태 */
  muted?: boolean;
  onToggleMuted?: () => void;
};

/**
 * 홈 피드의 글 한 개. 인스타그램처럼 테두리 상자 없이 위에서 아래로 쌓는다
 * (docs/superpowers/specs/2026-12-11-home-feed-and-tab-bar-design.md의 배치 스케치).
 */
export function PostItem({
  post,
  width,
  onToggleLike,
  onOpen,
  onAuthorPress,
  active,
  preload,
  muted,
  onToggleMuted,
}: PostItemProps) {
  const authorId = post.author?.userId;
  const { t } = useTranslation();
  return (
    <View testID="post-item" style={styles.item}>
      <PostAuthorRow
        imageUrl={post.author?.profile_image_url}
        nickname={post.author?.nickname}
        createdAt={post.createdAt}
        address={post.location?.address}
        // 주소가 없어도 위치 줄을 남겨 글마다 머리 높이를 맞춘다
        addressFallback={t('home.unknownLocation')}
        onAuthorPress={
          authorId != null && onAuthorPress ? () => onAuthorPress(authorId) : undefined
        }
        onMorePress={() => openPostMenu({ postId: post.id, authorId })}
      />
      <MediaCarousel
        post={post}
        width={width}
        onOpen={() => onOpen(post.id)}
        active={active}
        preload={preload}
        muted={muted}
        onToggleMuted={onToggleMuted}
      />
      {/* 댓글은 바텀시트(app/post/[postId]/comments)로 연다 */}
      <PostActionBar
        liked={post.social?.isLiked ?? false}
        likeCount={post.social?.likeCount ?? 0}
        commentCount={post.social?.commentCount ?? 0}
        shareUrl={post.social?.url}
        onToggleLike={(liked) => onToggleLike(post.id, liked)}
        onOpenComments={() =>
          openPostComments({
            postId: post.id,
            authorId: post.author?.userId,
            authorName: post.author?.nickname,
          })
        }
        style={styles.actions}
      />
      <PostText activity={post.activity} onOpen={() => onOpen(post.id)} />
      <WorkoutStats
        stats={post.stats}
        deviceName={post.dataSource?.deviceName}
        onPress={() => onOpen(post.id)}
        accessibilityHint={t('home.openPost')}
        style={styles.stats}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { paddingBottom: 16, gap: 6 },
  actions: { paddingVertical: 8 },
  stats: { paddingHorizontal: layout.screenMargin },
});
