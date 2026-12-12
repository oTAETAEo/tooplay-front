import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { openPostComments } from '@/shared/lib/post-routes';
import { PostActionBar, PostAuthorRow } from '@/shared/ui';

import type { HomePost } from '../types';
import { MediaCarousel } from './media-carousel';
import { PostText } from './post-text';
import { WorkoutStats } from './workout-stats';

type PostItemProps = {
  post: HomePost;
  /** 화면 가로. 사진과 지도는 이 크기의 정사각형이다 */
  width: number;
  onToggleLike: (postId: number, liked: boolean) => void;
  /** 사진, 지도, 본문, 기록 줄을 누르면 글 상세를 연다 */
  onOpen: (postId: number) => void;
  /** 작성자(사진, 닉네임)를 누르면 그 회원 id로 부른다. 작성자를 모르면 누를 수 없다 */
  onAuthorPress?: (userId: number) => void;
};

/**
 * 홈 피드의 글 한 개. 인스타그램처럼 테두리 상자 없이 위에서 아래로 쌓는다
 * (docs/superpowers/specs/2026-12-11-home-feed-and-tab-bar-design.md의 배치 스케치).
 */
export function PostItem({ post, width, onToggleLike, onOpen, onAuthorPress }: PostItemProps) {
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
      />
      <MediaCarousel post={post} width={width} onOpen={() => onOpen(post.id)} />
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
      <WorkoutStats post={post} onOpen={() => onOpen(post.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { paddingBottom: 16, gap: 6 },
  actions: { paddingVertical: 8 },
});
