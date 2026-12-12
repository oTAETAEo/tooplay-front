import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';

import { followUser, unfollowUser } from '@/shared/api/follow';

import { getShokFeed, likePost, unlikePost } from './api';
import type { ShokFeedPage, ShokPost, ShokPostSocial } from './types';

export const shokKeys = {
  all: ['shok'] as const,
  feed: () => [...shokKeys.all, 'feed'] as const,
};

type FeedData = InfiniteData<ShokFeedPage, number>;

/** 쇽 목록. 끝에 가까워지면 다음 페이지를 붙인다. */
export function useShokFeed() {
  return useInfiniteQuery({
    queryKey: shokKeys.feed(),
    queryFn: ({ pageParam }) => getShokFeed(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
  });
}

/** 캐시의 모든 글 중 고를 글의 소셜 정보만 바꾼다. 소셜 정보가 없는 글은 그대로 둔다. */
function updateSocial(
  queryClient: QueryClient,
  match: (post: ShokPost) => boolean,
  update: (social: ShokPostSocial) => ShokPostSocial,
) {
  queryClient.setQueryData<FeedData>(shokKeys.feed(), (data) => {
    if (!data) return data;
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        activitySimples: page.activitySimples.map((post) =>
          post.social && match(post) ? { ...post, social: update(post.social) } : post,
        ),
      })),
    };
  });
}

function setLiked(queryClient: QueryClient, postId: number, liked: boolean) {
  updateSocial(
    queryClient,
    (post) => post.id === postId && post.social?.isLiked !== liked,
    (social) => ({
      ...social,
      isLiked: liked,
      likeCount: Math.max(0, social.likeCount + (liked ? 1 : -1)),
    }),
  );
}

function setFollowing(queryClient: QueryClient, userId: number, following: boolean) {
  updateSocial(
    queryClient,
    (post) => post.author?.userId === userId,
    (social) => ({ ...social, isFollowing: following }),
  );
}

type ToggleLike = { postId: number; liked: boolean };

/**
 * 좋아요 누르기/취소. 누르자마자 화면에 반영하고(낙관적 업데이트), 서버가 실패하면 그 동작만 되돌린다.
 * 성공해도 목록을 다시 받지 않는다(무작위 순서라 다시 받으면 보던 글이 바뀐다).
 */
export function useToggleShokLike({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ postId, liked }: ToggleLike) => (liked ? likePost(postId) : unlikePost(postId)),
    onMutate: async ({ postId, liked }) => {
      await queryClient.cancelQueries({ queryKey: shokKeys.feed() });
      setLiked(queryClient, postId, liked);
    },
    onError: (error, { postId, liked }) => {
      setLiked(queryClient, postId, !liked);
      onError?.(error);
    },
  });
}

type ToggleFollow = { userId: number; following: boolean };

/**
 * 작성자 팔로우/취소. 같은 작성자의 글이 목록에 여럿 있을 수 있어 모두 함께 바꾼다.
 * 서버가 실패하면 모두 원래대로 되돌린다.
 */
export function useToggleFollow({ onError }: { onError?: (error: unknown) => void } = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, following }: ToggleFollow) =>
      following ? followUser(userId) : unfollowUser(userId),
    onMutate: async ({ userId, following }) => {
      await queryClient.cancelQueries({ queryKey: shokKeys.feed() });
      setFollowing(queryClient, userId, following);
    },
    onError: (error, { userId, following }) => {
      setFollowing(queryClient, userId, !following);
      onError?.(error);
    },
  });
}

/**
 * 댓글을 쓰거나 지운 뒤 쇽에 보이는 그 글의 댓글 수를 맞춘다.
 * 댓글 시트(다른 기능)는 이 파일을 import하지 않고, 라우트 파일이 이 함수를 이어 준다.
 */
export function adjustShokCommentCount(queryClient: QueryClient, postId: number, delta: 1 | -1) {
  updateSocial(
    queryClient,
    (post) => post.id === postId,
    (social) => ({ ...social, commentCount: Math.max(0, social.commentCount + delta) }),
  );
}
