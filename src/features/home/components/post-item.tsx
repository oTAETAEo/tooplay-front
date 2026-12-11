import { StyleSheet, View } from 'react-native';

import type { HomePost } from '../types';
import { MediaCarousel } from './media-carousel';
import { PostActions } from './post-actions';
import { PostHeader } from './post-header';
import { PostText } from './post-text';
import { WorkoutStats } from './workout-stats';

type PostItemProps = {
  post: HomePost;
  /** 화면 가로. 사진과 지도는 이 크기의 정사각형이다 */
  width: number;
  onToggleLike: (postId: number, liked: boolean) => void;
  /** 사진, 지도, 본문, 기록 줄을 누르면 글 상세를 연다 */
  onOpen: (postId: number) => void;
};

/**
 * 홈 피드의 글 한 개. 인스타그램처럼 테두리 상자 없이 위에서 아래로 쌓는다
 * (docs/superpowers/specs/2026-12-11-home-feed-and-tab-bar-design.md의 배치 스케치).
 */
export function PostItem({ post, width, onToggleLike, onOpen }: PostItemProps) {
  return (
    <View testID="post-item" style={styles.item}>
      <PostHeader post={post} />
      <MediaCarousel post={post} width={width} onOpen={() => onOpen(post.id)} />
      <PostActions post={post} onToggleLike={onToggleLike} />
      <PostText activity={post.activity} onOpen={() => onOpen(post.id)} />
      <WorkoutStats post={post} onOpen={() => onOpen(post.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { paddingBottom: 16, gap: 6 },
});
